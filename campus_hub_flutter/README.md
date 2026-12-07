# Campus Hub — Flutter, №14 зертханалық жұмыс

Бұл — Campus Hub іс-шаралар экранының жеке Flutter нұсқасы. Негізгі Expo / React Native жобасы репозиторий түбірінде сақталған.

## Іске қосу

Flutter **3.50.2 / Dart 3.14.2** нұсқаларымен тексерілді. `pubspec.yaml` ішіндегі Dart талабына сай SDK керек.
VS Code-та Flutter кеңейтімін орнатып, `campus_hub_flutter` бумасын ашыңыз.

```powershell
flutter --version
flutter doctor
flutter pub get
flutter devices
flutter run -d chrome
```

Android эмуляторы үшін `flutter run` пәрменінен құрылғыны таңдаңыз. iOS жинау үшін macOS/Xcode керек.
Expo Go Flutter жобасын ашпайды. Осы экранға Node.js сервері, тіркелу немесе Firebase қажет емес.

## Экранда не бар

- Қою көк AppBar, оқу орнының белгішесі және Campus Hub тақырыбы.
- SQL Workshop — 20 орын; AppStorm Meetup — 35 орын; IT Hackathon — 50 орын.
- `ListView.builder` арқылы құрылған үш карточка.
- Әр карточканың «Толығырақ» батырмасы таңдалған атау мен орын санын көрсетеді; «Жабу» диалогты жабады.
- Қазақша таңбаларды қолдайтын Noto Sans қаріптері қосымшада сақталады; қаріпті сыртқы сайттан жүктеу қажет емес. Қаріп лицензиясы: `assets/fonts/LICENSE.txt`.

Код: [`lib/main.dart`](lib/main.dart). Flutter 3.50.2 үлгісі қолданатын Material компоненттері `material_ui` пакетінде; нұсқалар `pubspec.lock` ішінде бекітілген.

## Hot reload көрсету

1. `flutter run -d chrome` арқылы іске қосыңыз.
2. `lib/main.dart` ішіндегі AppBar мәтінін уақытша `Campus Hub · Reload` деп өзгертіп, сақтаңыз.
3. Терминалда `r` басыңыз: жаңа тақырып пайда болады.
4. Бастапқы мәтінді қайтарып, қайта `r` басыңыз. Бастапқы `const` деректерді өзгерткенде қажет болса `R` арқылы hot restart жасаңыз.

Бұл екі бағыттағы жаңарту браузерде орындалды. Журнал мен скриншот [ортақ есепте](../docs/LABS_12_14_KZ.md) берілген.

## Тексеру

```powershell
flutter analyze
flutter test
flutter build web --no-web-resources-cdn
```

6 тест: бастапқы деректер, үш карточканың көрсетілуі, үш диалогтың ашылып жабылуы және 320×640 экранда 1.3 мәтін масштабы.
Web нұсқасы браузерде тексерілді; Android/iOS құрылғыларында іске қосу бұл ортада орындалған жоқ.

![Flutter іс-шаралар экраны](../docs/evidence/14-flutter-list.png)
