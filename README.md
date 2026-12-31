# Campus

A school portal for grades 1–6, built with Laravel 13, Fortify, Inertia, React and TypeScript.

## Local startup

From the lms folder, run `php artisan serve --host=127.0.0.1 --port=8000` and open [the portal](http://localhost:8000). Laravel uses the database configured in `.env`. For live frontend edits, run `npm run dev` in a second terminal.

For a new checkout, install PHP and Node dependencies with `composer install` and `npm ci`. Copy .env.example to .env only if .env is missing, generate an application key for that new installation and configure the database. Create database/database.sqlite for SQLite or configure the PostgreSQL connection. Run `php artisan migrate` and `npm run build`.

## Provision a school

Public registration is disabled. Run this command once per new school, replacing the example details.

```powershell
php artisan school:create "Example Elementary" principal@example.test --name="Alex Rivera"
```

For a local demo school with Faker-generated classes and activity, add `--sample`:

```powershell
php artisan school:create "Willow Park Elementary" principal@willow.example.test --name="Alex Rivera" --sample
```

The command prints a temporary administrator password once. Change it under **Account settings → Security**. Add `--sample` in local or test environments to create one class for each grade, Faker-generated teachers and students, one parent per grade linked to two students, three subjects with scheduled goals per grade, sample progress, pet profiles and game history. Each class has an active challenge and one unfinished round. Sample accounts use `example.test` addresses and random passwords. To sign in as a teacher, student or parent, edit the sample account in **People** and set a password.

For the local **Demo School**, run `php artisan db:seed`. On a fresh installation or the original four-account demo, it builds six sections and reuses the demo teacher, student and parent in Grade 1 Maple. It leaves existing passwords and subjects unchanged and does not rebuild a demo that already has an academic year. Every student has example progress in the newly created subjects recorded by their section teacher.

Sample schools also get a downloadable plant-observation guide and a three-question practice quiz in each grade. The first Demo School quiz has a few example student results. Run `php artisan db:seed` again in local development to add missing examples to an existing Demo School. Use `php artisan school:create "Willow Park Elementary" teacher@example.test --name="Alex Rivera" --sample` to create a separate school with sample classroom content.

1. Review the name, address and time zone in **School settings**.
2. Create an academic year and add grading periods inside its dates.
3. Add teachers and students in **People**. The CSV template uses name, email, role and password. Each file can contain up to 500 rows and must be at most 1 MB. Use school-managed addresses. Keep temporary credentials private and remove the CSV after import.
4. Create a section for a grade, open it and choose **Manage roster**. Students may belong to one section per academic year. Teachers may teach several sections.
5. Add subjects by grade. Students and teachers on the section roster are assigned to all subjects for that grade. Open a subject card and choose **Details** to see current sections and teachers or manage competencies. Open **Manage roster** from a section to change membership across its subjects.

## Learning maps and families

1. In **Academic years**, set the current year and add grading periods. Ensure students and teachers are assigned to their section for that year.
2. In **Learning maps**, choose a grade and subject. Add competencies, set a period on each and use the arrows to change the order within a period. New goals start unscheduled. The competency list and order stay with the subject. The schedule belongs to the selected school year.
3. Teachers open **Learning maps**, choose an assigned section and student and set each goal to **Not started**, **Practicing** or **Mastered**. Changes save immediately. The first unfinished goal is highlighted. Every mastered goal counts for 10 XP. Completing a subject earns the champion label. Both reflect the current record.
4. To give a family access, create a **Parent** account in **People**. Filter by Parent and open **Children** on the parent’s row. Confirm the student’s identity and the parent’s authorization before linking. Unlinking removes access to that child. A parent can have several children, and a child can have more than one parent.
5. Parents can switch between active linked children and see their class, teachers and progress. Students can see their own maps. Both views are read-only. Progress follows students between sections in the same school year. A new year starts with no mastery entries.

## Subject cards and open forum

Open **Subjects** and choose a card. **Materials & quizzes** shows the newest posts first. Teachers can add topic files or create a quiz here. The subject is filled in and the section choices are limited to that grade. Students can download files and take quizzes from the list.

Teachers can also choose a subject when posting from **Class materials** or **Quizzes**. General posts stay on those pages. Use **Assign subject** on an older post when all its sections share a grade and you still teach them all. This keeps the original files, audience and quiz results.

Choose **Open forum** on a card or inside a subject. Teachers and students can start posts, comment, reply to a specific comment, and vote on posts and comments. Sort the feed by **New**, **Top**, or **Most discussed**. Choose a post title to open the conversation and use the reply count to collapse or expand a branch.

The free Tiptap editor supports text formatting, lists, quotes, inline code, and web links. Messages can contain up to 5,000 characters. Existing plain-text messages remain readable.

Each discussion belongs to one current section. Teachers assigned to that section and school administrators can remove replies or entire discussions. Removing a single comment keeps its replies in the discussion. Parents retain their existing access to announcements and learning maps.

## Announcements, class materials and quizzes

Run `php artisan migrate` and `npm run build` when deploying. Open the three pages from the sidebar or a current section. Starting from a section preselects it in the form.

- **Announcements** lets administrators post across the school or to selected sections. Teachers choose one, several or all of their current sections. Choose students, parents or both. Parents receive section posts through active linked children. Administrators and teachers assigned to the section can review its posts.
- **Class materials** lets teachers post files under a topic with an optional description. Enrolled students can download them. Both materials and announcements support up to three files of 2 MB each, including PDF, PowerPoint, Word, Excel, TXT, JPG and PNG. Downloads use private local storage and recheck access on every request.
- **Quizzes** lets teachers publish up to 20 multiple-choice questions with two to four choices each. Each student submits once and receives a score. The author and school administrators can review results by section. Grades stay separate from games and learning maps.

Section posts keep the destinations chosen at publication. Visibility follows current-year assignments and enrollment. Teachers can delete their own posts while assigned to all targeted sections. Administrators can remove posts at their school. Deleting a quiz removes its results.

## Phase 2 · Class games

Apply the migration with `php artisan migrate` and rebuild the frontend with `npm run build`. Teachers and students can then open **Class games** at `/games` with their current-year section.

1. Teachers choose an assigned section and select **Start challenge**. Give the class a name for its challenge and a goal of 5 to 500 stars. Each section can have one active challenge at a time.
2. Students choose **Math mix** to solve equations or **Word scramble** to spell words from clues. Each round has five questions based on the section’s grade. Students can tap letters or type the answer. A completed round updates their personal best.
3. Each correct answer in a round started during the challenge adds one star until the class reaches its goal or a teacher ends the challenge. The class sees the total and contributor count. Students see only their own contribution and best scores. The games page refreshes class progress every 15 seconds and when a student returns from a game.
4. Students can practice outside challenges. Returning to a game resumes an unfinished round for the same challenge or practice session. Earlier rounds never add stars to a new goal. Games do not change learning-map mastery or XP.

## Phase 3 · My pet

Run `php artisan migrate` and `npm run build` when deploying this update. Active students with a school can open **My pet** at `/my-pet`. Each student can adopt a cat, puppy or bunny immediately, pick a name and color, and change those choices later. Tap the pet for hearts or use the trick buttons.

Each finished class game round and each learning goal first mastered in a school year earns one pet point. Practice counts at any score. The migration credits existing completed rounds and mastered goals. Points stay with the student at that school across school years. Correcting a goal keeps its reward and marking it mastered again in the same year gives no extra point. These rewards leave XP and class stars unchanged.

Hop is available right away. The scarf, spin, glasses, flower, rainbow and crown unlock at 1, 2, 3, 5, 6 and 8 points. Select an accessory to wear it, then select it again to take it off. Wearing an item keeps your points.

The AI buddy uses a local nearest-neighbor recommender. It selects short, prewritten messages based on the student's two most recent round scores and includes encouragement for reaching a goal. New learners get starter messages. The arrow button in the speech bubble shows another message. No chat, external model or API key is involved.

## Where to change things

| Area              | Entry point                                                                                                                                                           |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Routes and access | routes/web.php, routes/structure.php, SchoolAdmin middleware and FortifyServiceProvider                                                                               |
| Read permissions  | CampusController scopes section queries by school and role. Student responses omit the class roster.                                                                  |
| Writes            | PeopleController handles accounts. Calendar, section and subject controllers share SchoolWriteController for school-scoped transactions.                              |
| Screens           | resources/js/pages/dashboard.tsx selects a feature module from resources/js/campus using the route name.                                                              |
| Shared UI         | Use shadcn/ui, SelectField and Editor. data-table.tsx wraps MUI X Data Grid for directories and rosters. section-preview.tsx uses Material UI Table for the overview. |
| Appearance        | resources/css/campus.css contains portal colors, form styles, table layout and responsive rules.                                                                      |
| Tests             | tests/Feature covers access, account import, authentication, calendars, section membership and curriculum settings.                                                   |

## Verification

```powershell
npm run types:check
npm run check
npm run build
php vendor/bin/pint --test
php vendor/bin/phpstan analyse --memory-limit=768M
php artisan test
```

Use a separate database for tests. The bundled PHPUnit configuration uses in-memory SQLite. Keep the application key, mail credentials, database files and logs out of source control.

## Before a school pilot

The local mailer writes reset links to the Laravel log. Set up a school-approved mail transport and the correct APP_URL before issuing real accounts. Use HTTPS, disable debug mode, verify backups and restore procedures, and test access controls and load with synthetic records on the target database. Remove demo data by deploying a fresh, separately provisioned database. Lessons and AI lesson recommendations remain future features.
