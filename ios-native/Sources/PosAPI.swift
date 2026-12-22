import Foundation

struct MenuOption: Codable, Identifiable {
    let id: Int
    let name: String
    let group_name: String
    let price: Int
}
struct MenuItem: Codable, Identifiable {
    let id: Int
    let name: String
    let category: String
    let price: Int
    let options: [MenuOption]
}
struct Store: Codable, Identifiable {
    let id: String
    let name: String
    let address: String
    let status: String
}
struct MenuResponse: Codable {
    let menu: [MenuItem]
    let stores: [Store]
}
struct OrderLine: Codable {
    let name: String
    let qty: Int
    let state: String
    let price: Int
    let note: String?
}
struct OrderRecord: Codable, Identifiable {
    let id: Int
    let created_at: String
    let store_id: String
    let lines: [OrderLine]
}
struct BagLine: Codable, Identifiable {
    let id: String
    let itemId: Int
    let name: String
    let optionIds: [Int]
    let optionNames: [String]
    let unitPrice: Int
    var qty: Int
}
struct APIError: LocalizedError {
    let message: String
    var errorDescription: String? { message }
}

actor PosAPI {
    static let origin = "https://kebbos-shared-pos-staging.up.railway.app"
    private let session: URLSession
    init() {
        let config = URLSessionConfiguration.default
        config.httpCookieStorage = .shared
        config.httpShouldSetCookies = true
        config.timeoutIntervalForRequest = 20
        session = URLSession(configuration: config)
    }
    func request<T: Decodable>(_ path: String, body: [String: Any]? = nil) async throws -> T {
        guard let url = URL(string: Self.origin + "/api/customer" + path) else {
            throw APIError(message: "Invalid POS address")
        }
        var req = URLRequest(url: url)
        req.setValue("application/json", forHTTPHeaderField: "Accept")
        if let body {
            req.httpMethod = "POST"
            req.setValue("application/json", forHTTPHeaderField: "Content-Type")
            req.setValue(Self.origin, forHTTPHeaderField: "Origin")
            req.httpBody = try JSONSerialization.data(withJSONObject: body)
        }
        let (data, response) = try await session.data(for: req)
        guard let http = response as? HTTPURLResponse else { throw APIError(message: "Invalid POS response") }
        guard (200..<300).contains(http.statusCode) else {
            let obj = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any]
            throw APIError(message: obj?["error"] as? String ?? "POS returned HTTP \(http.statusCode)")
        }
        return try JSONDecoder().decode(T.self, from: data)
    }
}
struct SessionReply: Decodable { let reference: String }
struct OrderReply: Decodable { let number: String }
