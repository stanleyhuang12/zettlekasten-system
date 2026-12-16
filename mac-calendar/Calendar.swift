import EventKit
import Foundation

@main
struct AthensCalendar {
    static func respond(_ result: [String: Any]) throws {
        FileHandle.standardOutput.write(try JSONSerialization.data(withJSONObject: result))
    }

    @MainActor
    static func main() async throws {
        let args = Array(CommandLine.arguments.dropFirst())
        // Never request permission on startup or when restoring a previously selected calendar.
        guard args == ["list"] || (args.count == 4 && args.first == "week") else {
            return try respond(["error": "Invalid calendar request."])
        }
        let store = EKEventStore()
        if args == ["list"], EKEventStore.authorizationStatus(for: .event) == .notDetermined {
            _ = try? await store.requestFullAccessToEvents()
        }
        guard EKEventStore.authorizationStatus(for: .event) == .fullAccess else {
            return try respond(["error": "Allow Athens Calendar in System Settings → Privacy & Security → Calendars, then try again."])
        }
        if args == ["list"] {
            let calendars = store.calendars(for: .event).map {
                ["id": $0.calendarIdentifier, "name": $0.title ?? "", "account": $0.source.title ?? ""]
            }
            return try respond(["calendars": calendars])
        }
        guard let calendar = store.calendar(withIdentifier: args[1]),
              let start = Double(args[2]), let end = Double(args[3]),
              end > start, end - start <= 8 * 86400 else {
            return try respond(["error": "Calendar unavailable. Choose a calendar again."])
        }
        let range = store.predicateForEvents(withStart: Date(timeIntervalSince1970: start),
                                             end: Date(timeIntervalSince1970: end), calendars: [calendar])
        let events = store.events(matching: range).filter { $0.status != .canceled }.map { event -> [String: Any] in
            ["title": event.title ?? "", "start": event.startDate.timeIntervalSince1970,
             "end": event.endDate.timeIntervalSince1970, "allDay": event.isAllDay]
        }
        try respond(["events": events])
    }
}
