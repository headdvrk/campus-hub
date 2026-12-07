import 'package:material_ui/material_ui.dart';

void main() => runApp(const CampusHubApp());

@immutable
class EventItem {
  const EventItem({required this.id, required this.title, required this.seats});
  final int id;
  final String title;
  final int seats;
}

// Lab 14 uses local data intentionally: no API, Firebase or auth is copied.
const events = <EventItem>[
  EventItem(id: 1, title: 'SQL Workshop', seats: 20),
  EventItem(id: 2, title: 'AppStorm Meetup', seats: 35),
  EventItem(id: 3, title: 'IT Hackathon', seats: 50),
];

class CampusHubApp extends StatelessWidget {
  const CampusHubApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Campus Hub',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        useMaterial3: true,
        fontFamily: 'NotoSans',
        colorScheme: ColorScheme.fromSeed(seedColor: const Color(0xFF005DAC)),
        scaffoldBackgroundColor: const Color(0xFFEEF3FA),
        appBarTheme: const AppBarTheme(
          backgroundColor: Color(0xFF091A2C),
          foregroundColor: Colors.white,
        ),
      ),
      home: const EventsScreen(),
    );
  }
}

class EventsScreen extends StatelessWidget {
  const EventsScreen({super.key});

  void _showDetails(BuildContext context, EventItem event) {
    showDialog<void>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        key: ValueKey('details-${event.id}'),
        scrollable: true,
        icon: const Icon(Icons.event_available, color: Color(0xFF005DAC)),
        title: Text(event.title),
        content: Text('Орын саны: ${event.seats}'),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(),
            child: const Text('Жабу'),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        leading: const Icon(Icons.school_outlined),
        title: const Text('Campus Hub'),
      ),
      body: SafeArea(
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 720),
            child: Padding(
              padding: const EdgeInsets.all(20),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.all(22),
                    decoration: BoxDecoration(
                      gradient: const LinearGradient(
                        colors: [Color(0xFF005DAC), Color(0xFF091A2C)],
                      ),
                      borderRadius: BorderRadius.circular(24),
                    ),
                    child: const Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'ALT UNIVERSITY',
                          style: TextStyle(
                            color: Color(0xFFFFB547),
                            fontSize: 12,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                        SizedBox(height: 8),
                        Text(
                          'Іс-шаралар',
                          style: TextStyle(
                            color: Colors.white,
                            fontSize: 28,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                        SizedBox(height: 6),
                        Text(
                          'Кездесулер мен жаңа мүмкіндіктер',
                          style: TextStyle(color: Colors.white),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 18),
                  const Text(
                    '3 іс-шара',
                    style: TextStyle(fontWeight: FontWeight.w600),
                  ),
                  const SizedBox(height: 10),
                  Expanded(
                    child: ListView.builder(
                      key: const ValueKey('events-list'),
                      itemCount: events.length,
                      itemBuilder: (context, index) {
                        final event = events[index];
                        return Card(
                          key: ValueKey('event-${event.id}'),
                          margin: const EdgeInsets.only(bottom: 12),
                          elevation: 0,
                          color: Colors.white,
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(20),
                          ),
                          child: Column(
                            children: [
                              ListTile(
                                contentPadding: const EdgeInsets.fromLTRB(
                                  18,
                                  12,
                                  18,
                                  0,
                                ),
                                leading: const Icon(
                                  Icons.calendar_month_outlined,
                                  color: Color(0xFF005DAC),
                                ),
                                title: Text(
                                  event.title,
                                  style: const TextStyle(
                                    fontWeight: FontWeight.w700,
                                  ),
                                ),
                                subtitle: Text('${event.seats} орын'),
                              ),
                              Align(
                                alignment: Alignment.centerRight,
                                child: Padding(
                                  padding: const EdgeInsets.only(
                                    right: 12,
                                    bottom: 8,
                                  ),
                                  child: TextButton.icon(
                                    key: ValueKey('open-${event.id}'),
                                    onPressed: () =>
                                        _showDetails(context, event),
                                    icon: const Icon(
                                      Icons.arrow_forward,
                                      size: 18,
                                    ),
                                    label: const Text('Толығырақ'),
                                  ),
                                ),
                              ),
                            ],
                          ),
                        );
                      },
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
