import 'package:campus_hub_flutter/main.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('shared event data contains the required three events', () {
    expect(events.map((event) => event.title), [
      'SQL Workshop',
      'AppStorm Meetup',
      'IT Hackathon',
    ]);
    expect(events.map((event) => event.seats), [20, 35, 50]);
    expect(events.map((event) => event.id).toSet().length, 3);
  });
  testWidgets('shows heading and all three event cards', (tester) async {
    await tester.pumpWidget(const CampusHubApp());
    expect(find.text('Campus Hub'), findsOneWidget);
    expect(find.text('Іс-шаралар'), findsOneWidget);
    for (final event in events) {
      expect(find.text(event.title), findsOneWidget);
      expect(find.text('${event.seats} орын'), findsOneWidget);
    }
    expect(find.text('Толығырақ'), findsNWidgets(3));
  });
  for (final event in events) {
    testWidgets('details and close for ${event.title}', (tester) async {
      await tester.pumpWidget(const CampusHubApp());
      await tester.ensureVisible(find.byKey(ValueKey('open-${event.id}')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(ValueKey('open-${event.id}')));
      await tester.pumpAndSettle();
      final dialog = find.byType(AlertDialog);
      expect(dialog, findsOneWidget);
      expect(
        find.descendant(of: dialog, matching: find.text(event.title)),
        findsOneWidget,
      );
      expect(find.text('Орын саны: ${event.seats}'), findsOneWidget);
      await tester.tap(find.text('Жабу'));
      await tester.pumpAndSettle();
      expect(dialog, findsNothing);
      expect(find.text('Campus Hub'), findsOneWidget);
    });
  }
  testWidgets('small phone and large text remain scrollable', (tester) async {
    tester.view.physicalSize = const Size(320, 640);
    tester.view.devicePixelRatio = 1;
    tester.platformDispatcher.textScaleFactorTestValue = 1.3;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
    await tester.pumpWidget(const CampusHubApp());
    await tester.scrollUntilVisible(find.byKey(const ValueKey('open-3')), 100);
    await tester.ensureVisible(find.byKey(const ValueKey('open-3')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const ValueKey('open-3')));
    await tester.pumpAndSettle();
    expect(find.byType(AlertDialog), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
}
