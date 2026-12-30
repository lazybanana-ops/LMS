# Campus

A school portal for grades 1–6, built with Laravel 13, Fortify, Inertia, React and TypeScript.

## Local startup

From the lms folder, run `php artisan serve --host=127.0.0.1 --port=8023` and open [the portal](http://127.0.0.1:8023). The current installation has a local SQLite database and a production frontend build. For live frontend edits, run `npm run dev` in a second terminal.

For a new checkout, install PHP and Node dependencies with `composer install` and `npm ci`. Copy .env.example to .env only if .env is missing, generate an application key for that new installation and configure the database. Create database/database.sqlite for SQLite or configure the PostgreSQL connection. Run `php artisan migrate` and `npm run build`.

## Provision a school

Public registration is disabled. Run this command once per new school, replacing the example details.

```powershell
php artisan school:create "Example Elementary" principal@example.test --name="Alex Rivera"
```

The command prints a temporary administrator password once. Change it under **Account settings → Security**. The optional `--sample` flag adds fictional classes, people and subjects in local or test environments. Each sample teacher and student has a random password. For testing a specific role, edit the account in **People** and set a new password.

1. Review the name, address and time zone in **School settings**.
2. Create an academic year and add grading periods inside its dates.
3. Add teachers and students in **People**. The CSV template uses name, email, role and password. Each file can contain up to 500 rows and must be at most 1 MB. Use school-managed addresses. Keep temporary credentials private and remove the CSV after import.
4. Create a section for a grade, open it and choose **Manage roster**. Students may belong to one section per academic year. Teachers may teach several sections.
5. Add subjects by grade. Expand a subject to manage its competencies.

## Learning maps and families

1. In **Academic years**, set the current year and add grading periods. Ensure students and teachers are assigned to their section for that year.
2. In **Learning maps**, choose a grade and subject. Add competencies, set a period on each and use the arrows to change the order within a period. New goals start unscheduled. The competency list and order stay with the subject. The schedule belongs to the selected school year.
3. Teachers open **Learning maps**, choose an assigned section and student and set each goal to **Not started**, **Practicing** or **Mastered**. Changes save immediately. The first unfinished goal is highlighted. Every mastered goal counts for 10 XP. Completing a subject earns the champion label. Both reflect the current record.
4. To give a family access, create a **Parent** account in **People**. Filter by Parent and open **Children** on the parent’s row. Confirm the student’s identity and the parent’s authorization before linking. Unlinking removes access to that child. A parent can have several children, and a child can have more than one parent.
5. Parents can switch between active linked children and see their class, teachers and progress. Students can see their own maps. Both views are read-only. Progress follows students between sections in the same school year. A new year starts with no mastery entries.

## Where to change things

| Area              | Entry point                                                                                                                                                                                      |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Routes and access | routes/web.php, routes/structure.php, SchoolAdmin middleware and FortifyServiceProvider                                                                                                          |
| Read permissions  | CampusController scopes section queries by school and role. Student responses omit the class roster.                                                                                             |
| Writes            | PeopleController handles accounts. Calendar, section and subject controllers share SchoolWriteController for school-scoped transactions.                                                         |
| Screens           | resources/js/pages/dashboard.tsx selects a feature module from resources/js/campus using the route name.                                                                                         |
| Shared UI         | Use the shadcn/ui primitives and SelectField. layout.tsx contains navigation. forms.tsx contains Editor, RecordEditor, fields and delete confirmation. Sections and overview share SectionTable. |
| Appearance        | resources/css/campus.css contains portal colors, form styles, table layout and responsive rules.                                                                                                 |
| Tests             | tests/Feature covers access, account import, authentication, calendars, section membership and curriculum settings.                                                                              |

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

The local mailer writes reset links to the Laravel log. Set up a school-approved mail transport and the correct APP_URL before issuing real accounts. Use HTTPS, disable debug mode, verify backups and restore procedures, and test access controls and load with synthetic records on the target database. Remove demo data by deploying a fresh, separately provisioned database. Lessons and AI recommendations remain future features.
