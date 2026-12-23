import SwiftUI
import UIKit

@MainActor
final class CustomerModel: ObservableObject {
    @Published var menu: [MenuItem] = []
    @Published var stores: [Store] = []
    @Published var orders: [OrderRecord] = []
    @Published var popular: [Int] = []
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
            await loadPopular()
        } catch { connected = false; self.error = error.localizedDescription }
        loading = false
    }
    func changeStore(_ value: String) {
        store = value; requestKey = ""; popular = []; save()
        Task { await loadPopular() }
    }
    func loadPopular() async {
        let selected = store
        guard !selected.isEmpty else { return }
        struct Pick: Decodable { let id: Int }
        do {
            let picks: [Pick] = try await api.request("/popular?store=" + selected)
            if selected == store { popular = picks.map(\.id) }
        } catch { if selected == store { popular = [] } }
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
                .preferredColorScheme(.light)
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
                MenuView().toolbar(.hidden, for: .navigationBar)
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

private let photoCache = NSCache<NSString, UIImage>()

private func menuPhoto(_ name: String) -> UIImage? {
    let slug = name.lowercased().replacingOccurrences(of: "[^a-z0-9]+", with: "-", options: .regularExpression)
        .trimmingCharacters(in: CharacterSet(charactersIn: "-"))
    if let cached = photoCache.object(forKey: slug as NSString) { return cached }
    guard let url = Bundle.main.url(forResource: slug, withExtension: "jpg", subdirectory: "MenuPhotos"),
          let image = UIImage(contentsOfFile: url.path) else { return nil }
    photoCache.setObject(image, forKey: slug as NSString)
    return image
}

private struct BrandMark: View {
    var body: some View {
        if let url = Bundle.main.url(forResource: "logo", withExtension: "png", subdirectory: "MenuPhotos"),
           let image = UIImage(contentsOfFile: url.path) {
            Image(uiImage: image).resizable().scaledToFit().accessibilityLabel("Kebbo’s")
        } else {
            Text("Kebbo’s").font(.title2.weight(.semibold)).foregroundStyle(Color(red: 0, green: 0.39, blue: 0.23))
        }
    }
}

struct ProductPhoto: View {
    let name: String
    var body: some View {
        GeometryReader { proxy in
            ZStack {
                Color(red: 0.95, green: 0.95, blue: 0.95)
                if let image = menuPhoto(name) {
                    Image(uiImage: image).resizable().scaledToFill()
                        .frame(width: proxy.size.width, height: proxy.size.height).clipped()
                } else {
                    Text("Photo unavailable").font(.caption).foregroundStyle(.secondary)
                }
            }
        }.accessibilityHidden(true)
    }
}

struct MenuView: View {
    @EnvironmentObject var model: CustomerModel
    @State private var search = ""
    @State private var category = "All"
    @State private var selected: MenuItem?
    private let columns = [GridItem(.flexible(), spacing: 10, alignment: .top),
                           GridItem(.flexible(), spacing: 10, alignment: .top)]
    private var categories: [String] { ["All"] + Set(model.menu.map(\.category)).sorted() }
    private var filtered: [MenuItem] {
        model.menu.filter {
            (category == "All" || $0.category == category) &&
            (search.isEmpty || ($0.name + " " + $0.category).localizedCaseInsensitiveContains(search))
        }
    }
    private var popularItems: [MenuItem] {
        model.popular.compactMap { id in model.menu.first(where: { $0.id == id }) }
    }
    private func tile(_ item: MenuItem) -> some View {
        Button { selected = item } label: {
            VStack(alignment: .leading, spacing: 5) {
                Color.clear.aspectRatio(1, contentMode: .fit)
                    .overlay {
                        ProductPhoto(name: item.name)
                    }
                    .clipShape(RoundedRectangle(cornerRadius: 14))
                    .overlay(alignment: .bottomTrailing) {
                        Image(systemName: "plus").font(.system(size: 17, weight: .medium))
                            .foregroundStyle(Color(red: 0, green: 0.39, blue: 0.23))
                            .frame(width: 36, height: 36)
                            .background(.white, in: Circle()).padding(8)
                    }
                Text(item.name).font(.system(size: 16, weight: .medium)).foregroundStyle(.primary)
                Text(aud(item.price)).font(.subheadline).foregroundStyle(.secondary)
            }.frame(maxWidth: .infinity, alignment: .leading)
        }.buttonStyle(.plain)
    }
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                HStack(alignment: .center) {
                    BrandMark().frame(width: 150, height: 38)
                    Spacer()
                    Button { Task { await model.load() } } label: {
                        Image(systemName: "arrow.clockwise").font(.system(size: 17, weight: .medium))
                            .frame(width: 44, height: 44)
                            .background(Color(red: 0.94, green: 0.96, blue: 0.95), in: Circle())
                    }.accessibilityLabel("Refresh menu")
                }
                Menu {
                    ForEach(model.stores) { store in
                        Button(store.name + (store.status == "open" ? "" : " · Coming soon")) {
                            model.changeStore(store.id)
                        }.disabled(store.status != "open" || model.sending)
                    }
                } label: {
                    Label(model.stores.first(where: { $0.id == model.store })?.name ?? "Choose store",
                          systemImage: "location.fill")
                        .font(.subheadline.weight(.medium)).frame(maxWidth: .infinity, alignment: .leading)
                        .padding(12).background(Color(.secondarySystemBackground), in: RoundedRectangle(cornerRadius: 12))
                }
                if !model.connected && !model.loading {
                    Text(model.error).foregroundStyle(.secondary)
                    Button("Try again") { Task { await model.load() } }
                }
                HStack(spacing: 10) {
                    Image(systemName: "magnifyingglass").foregroundStyle(.secondary)
                    TextField("Search the menu", text: $search)
                        .textInputAutocapitalization(.never).autocorrectionDisabled()
                }
                .padding(.horizontal, 14).frame(height: 46)
                .background(Color(red: 0.94, green: 0.95, blue: 0.94), in: RoundedRectangle(cornerRadius: 14))
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 8) {
                        ForEach(categories, id: \.self) { cat in
                            Button(cat) { category = cat }
                                .font(.subheadline.weight(.medium)).padding(.horizontal, 14).padding(.vertical, 9)
                                .foregroundStyle(category == cat ? Color.white : Color.primary)
                                .background(category == cat ? Color(red: 0, green: 0.39, blue: 0.23) : Color(.secondarySystemBackground), in: Capsule())
                        }
                    }
                }
                if category == "All" && search.isEmpty && !popularItems.isEmpty {
                    Text("Popular at this store").font(.title3.weight(.semibold))
                    LazyVGrid(columns: columns, alignment: .leading, spacing: 16) {
                        ForEach(popularItems) { tile($0) }
                    }
                }
                Text(category == "All" ? "Menu" : category).font(.title2.weight(.semibold))
                LazyVGrid(columns: columns, alignment: .leading, spacing: 16) {
                    ForEach(filtered) { tile($0) }
                }
                if filtered.isEmpty && model.connected { Text("No matching items.").foregroundStyle(.secondary) }
            }.padding(16)
        }
        .background(Color.white)
        .sheet(item: $selected) { item in
            CustomiseView(item: item).environmentObject(model)
        }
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
                Section {
                    ProductPhoto(name: item.name).frame(height: 180).clipShape(RoundedRectangle(cornerRadius: 12))
                    Text(aud(item.price)).font(.title3)
                }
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
