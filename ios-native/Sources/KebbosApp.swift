import SwiftUI

@MainActor
final class CustomerModel: ObservableObject {
    @Published var menu: [MenuItem] = []
    @Published var stores: [Store] = []
    @Published var orders: [OrderRecord] = []
    @Published var bag: [BagLine] = []
    @Published var store = "hoppers-crossing"
    @Published var loading = true
    @Published var sending = false
    @Published var error = ""
    @Published var connected = false
    private let api = PosAPI()
    private let defaults = UserDefaults.standard
    private var requestKey = ""

    init() {
        if let data = defaults.data(forKey: "bag"),
           let saved = try? JSONDecoder().decode([BagLine].self, from: data) { bag = saved }
        store = defaults.string(forKey: "store") ?? store
        requestKey = defaults.string(forKey: "requestKey") ?? ""
    }
    private func save() {
        defaults.set(try? JSONEncoder().encode(bag), forKey: "bag")
        defaults.set(store, forKey: "store")
        defaults.set(requestKey, forKey: "requestKey")
    }
    func load() async {
        loading = true; error = ""
        do {
            let response: MenuResponse = try await api.request("/menu")
            let _: SessionReply = try await api.request("/session", body: [:])
            let history: [OrderRecord] = try await api.request("/orders")
            menu = response.menu; stores = response.stores; orders = history
            if !stores.contains(where: { $0.id == store && $0.status == "open" }) {
                store = stores.first(where: { $0.status == "open" })?.id ?? ""
                requestKey = ""; save()
            }
            connected = true
        } catch { connected = false; self.error = error.localizedDescription }
        loading = false
    }
    func changeStore(_ value: String) {
        store = value; requestKey = ""; save()
    }
    func add(_ item: MenuItem, options: [MenuOption], qty: Int) {
        let ids = options.map(\.id).sorted()
        let key = String(item.id) + ":" + ids.map { String($0) }.joined(separator: ",")
        if let index = bag.firstIndex(where: { $0.id == key }) {
            bag[index].qty = min(99, bag[index].qty + qty)
        } else {
            bag.append(BagLine(id: key, itemId: item.id, name: item.name, optionIds: ids,
                               optionNames: options.map(\.name),
                               unitPrice: item.price + options.reduce(0) { $0 + $1.price }, qty: qty))
        }
        requestKey = ""; save()
    }
    func adjust(_ line: BagLine, by delta: Int) {
        guard !sending, let index = bag.firstIndex(where: { $0.id == line.id }) else { return }
        bag[index].qty = min(99, bag[index].qty + delta)
        if bag[index].qty <= 0 { bag.remove(at: index) }
        requestKey = ""; save()
    }
    var total: Int { bag.reduce(0) { $0 + $1.unitPrice * $1.qty } }
    func submit() async {
        guard !sending, !bag.isEmpty, !store.isEmpty else { return }
        sending = true; error = ""
        if requestKey.isEmpty { requestKey = UUID().uuidString }
        save()
        let lines: [[String: Any]] = bag.map { ["id": $0.itemId, "qty": $0.qty, "optionIds": $0.optionIds] }
        do {
            let _: OrderReply = try await api.request("/orders", body: [
                "storeId": store, "requestKey": requestKey, "lines": lines
            ])
            bag = []; requestKey = ""; save()
            await refreshOrders()
        } catch {
            self.error = error.localizedDescription + " Retry uses the same order reference."
        }
        sending = false
    }
    func refreshOrders() async {
        do { orders = try await api.request("/orders") }
        catch { self.error = error.localizedDescription }
    }
}

func aud(_ cents: Int) -> String {
    let formatter = NumberFormatter()
    formatter.numberStyle = .currency
    formatter.locale = Locale(identifier: "en_AU")
    formatter.currencyCode = "AUD"
    return formatter.string(from: NSNumber(value: Double(cents) / 100)) ?? "$0.00"
}

@main
struct KebbosApp: App {
    @StateObject private var model = CustomerModel()
    var body: some Scene {
        WindowGroup {
            CustomerView().environmentObject(model)
                .tint(Color(red: 0, green: 0.39, blue: 0.23))
                .task { await model.load() }
        }
    }
}

struct CustomerView: View {
    @EnvironmentObject var model: CustomerModel
    @State private var tab = "Menu"
    var body: some View {
        TabView(selection: $tab) {
            NavigationStack {
                MenuView().navigationTitle("Kebbos")
                    .toolbar { ToolbarItem(placement: .navigationBarTrailing) {
                        Button("Refresh") { Task { await model.load() } }
                    }}
            }.tabItem { Label("Menu", systemImage: "fork.knife") }.tag("Menu")
            NavigationStack {
                BagView(onSubmitted: { tab = "Orders" }).navigationTitle("Your bag")
            }.tabItem { Label("Bag", systemImage: "bag") }.tag("Bag")
            NavigationStack {
                OrdersView().navigationTitle("Orders")
            }.tabItem { Label("Orders", systemImage: "clock") }.tag("Orders")
        }
        .overlay(alignment: .top) {
            if model.loading { ProgressView("Connecting to POS").padding().background(.regularMaterial, in: RoundedRectangle(cornerRadius: 12)) }
        }
    }
}

struct MenuView: View {
    @EnvironmentObject var model: CustomerModel
    @State private var search = ""
    @State private var category = "All"
    @State private var selected: MenuItem?
    private var categories: [String] { ["All"] + Set(model.menu.map(\.category)).sorted() }
    private var filtered: [MenuItem] {
        model.menu.filter {
            (category == "All" || $0.category == category) &&
            (search.isEmpty || ($0.name + " " + $0.category).localizedCaseInsensitiveContains(search))
        }
    }
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                Text("STAGING").font(.caption.weight(.semibold)).foregroundStyle(.secondary)
                Menu {
                    ForEach(model.stores) { store in
                        Button(store.name + (store.status == "open" ? "" : " · Coming soon")) {
                            model.changeStore(store.id)
                        }.disabled(store.status != "open" || model.sending)
                    }
                } label: {
                    Label(model.stores.first(where: { $0.id == model.store })?.name ?? "Choose store",
                          systemImage: "location.fill")
                        .font(.headline).frame(maxWidth: .infinity, alignment: .leading)
                        .padding(14).background(Color(.secondarySystemBackground), in: RoundedRectangle(cornerRadius: 14))
                }
                if !model.connected && !model.loading {
                    Text(model.error).foregroundStyle(.secondary)
                    Button("Try again") { Task { await model.load() } }
                }
                TextField("Search the menu", text: $search).textFieldStyle(.roundedBorder)
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack {
                        ForEach(categories, id: \.self) { cat in
                            Button(cat) { category = cat }
                                .font(.subheadline.weight(.medium))
                                .padding(.horizontal, 14).padding(.vertical, 9)
                                .background(category == cat ? Color.green.opacity(0.2) : Color(.secondarySystemBackground),
                                            in: Capsule())
                        }
                    }
                }
                Text(category == "All" ? "Menu" : category).font(.title2.weight(.semibold))
                ForEach(filtered) { item in
                    Button { selected = item } label: {
                        HStack(spacing: 14) {
                            Image(systemName: symbol(item.category))
                                .font(.title2).frame(width: 58, height: 58)
                                .background(Color.green.opacity(0.10), in: RoundedRectangle(cornerRadius: 12))
                            VStack(alignment: .leading, spacing: 4) {
                                Text(item.name).font(.body.weight(.medium)).foregroundStyle(.primary)
                                Text(aud(item.price)).font(.subheadline).foregroundStyle(.secondary)
                            }
                            Spacer()
                            Image(systemName: "plus.circle.fill").font(.title2)
                        }.padding(.vertical, 7)
                    }.buttonStyle(.plain)
                    Divider()
                }
                if filtered.isEmpty && model.connected { Text("No matching items.").foregroundStyle(.secondary) }
            }.padding(16)
        }
        .sheet(item: $selected) { item in
            CustomiseView(item: item).environmentObject(model)
        }
    }
    private func symbol(_ category: String) -> String {
        let c = category.lowercased()
        if c.contains("drink") || c.contains("coffee") { return "cup.and.saucer" }
        if c.contains("bowl") { return "takeoutbag.and.cup.and.straw" }
        if c.contains("dessert") { return "birthday.cake" }
        if c.contains("side") { return "fork.knife" }
        return "takeoutbag.and.cup.and.straw"
    }
}

struct CustomiseView: View {
    @EnvironmentObject var model: CustomerModel
    @Environment(\.dismiss) private var dismiss
    let item: MenuItem
    @State private var chosen = Set<Int>()
    @State private var qty = 1
    private var groups: [String] { Set(item.options.map(\.group_name)).sorted() }
    private var selected: [MenuOption] { item.options.filter { chosen.contains($0.id) } }
    private var total: Int { (item.price + selected.reduce(0) { $0 + $1.price }) * qty }
    var body: some View {
        NavigationStack {
            Form {
                Section { Text(aud(item.price)).font(.title3) }
                ForEach(groups, id: \.self) { group in
                    Section(group.isEmpty ? "Extras" : group) {
                        ForEach(item.options.filter { $0.group_name == group }) { opt in
                            Toggle(isOn: Binding(get: { chosen.contains(opt.id) }, set: { on in
                                if on {
                                    let multiple = group.isEmpty || ["sauce", "sauces"].contains(group.lowercased())
                                    if !multiple { for other in item.options where other.group_name == group { chosen.remove(other.id) } }
                                    chosen.insert(opt.id)
                                } else { chosen.remove(opt.id) }
                            })) {
                                Text(opt.name + (opt.price > 0 ? "  +" + aud(opt.price) : ""))
                            }
                        }
                    }
                }
                Section("Quantity") { Stepper("\(qty)", value: $qty, in: 1...99) }
            }
            .navigationTitle(item.name).navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Add · " + aud(total)) {
                        model.add(item, options: selected, qty: qty); dismiss()
                    }.disabled(model.sending)
                }
            }
        }
    }
}

struct BagView: View {
    @EnvironmentObject var model: CustomerModel
    var onSubmitted: () -> Void
    @State private var confirm = false
    var body: some View {
        List {
            if model.bag.isEmpty { Text("Your bag is empty.").foregroundStyle(.secondary) }
            ForEach(model.bag) { line in
                VStack(alignment: .leading, spacing: 6) {
                    Text(line.name).font(.headline)
                    if !line.optionNames.isEmpty { Text(line.optionNames.joined(separator: ", ")).font(.caption).foregroundStyle(.secondary) }
                    HStack {
                        Button { model.adjust(line, by: -1) } label: { Image(systemName: "minus.circle") }
                        Text("\(line.qty)")
                        Button { model.adjust(line, by: 1) } label: { Image(systemName: "plus.circle") }
                        Spacer()
                        Text(aud(line.unitPrice * line.qty))
                    }.buttonStyle(.borderless).disabled(model.sending)
                }
            }
            if !model.bag.isEmpty {
                Section {
                    Text("Total " + aud(model.total)).font(.headline)
                    Text("Unpaid staging pickup order. No card payment is collected.").font(.footnote).foregroundStyle(.secondary)
                    Button(model.sending ? "Sending…" : "Send staging order") { confirm = true }
                        .disabled(model.sending || !model.connected || model.store.isEmpty)
                }
            }
            if !model.error.isEmpty { Text(model.error).foregroundStyle(.red) }
        }
        .confirmationDialog("Send this test order to the staging POS?", isPresented: $confirm, titleVisibility: .visible) {
            Button("Send order") {
                Task { await model.submit(); if model.bag.isEmpty { onSubmitted() } }
            }
            Button("Cancel", role: .cancel) {}
        }
    }
}

struct OrdersView: View {
    @EnvironmentObject var model: CustomerModel
    var body: some View {
        List {
            if model.orders.isEmpty { Text("Your staging orders will appear here.").foregroundStyle(.secondary) }
            ForEach(model.orders) { order in
                Section("KB-\(order.id)") {
                    Text(order.created_at).font(.caption).foregroundStyle(.secondary)
                    ForEach(Array(order.lines.enumerated()), id: \.offset) { _, line in
                        Text("\(line.qty) × \(line.name) · \(line.state)")
                    }
                }
            }
            if !model.error.isEmpty { Text(model.error).foregroundStyle(.red) }
        }
        .refreshable { await model.refreshOrders() }
        .toolbar { Button("Refresh") { Task { await model.refreshOrders() } } }
    }
}
