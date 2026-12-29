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

## Where to change things

| Area              | Entry point                                                                                                                                        |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Routes and access | routes/web.php, routes/structure.php, SchoolAdmin middleware and FortifyServiceProvider                                                            |
| Read permissions  | CampusController scopes section queries by school and role. Student responses omit the class roster.                                               |
| Writes            | PeopleController handles accounts. Calendar, section and subject controllers share SchoolWriteController for school-scoped transactions.           |
| Screens           | resources/js/pages/dashboard.tsx selects a feature module from resources/js/campus using the route name.                                           |
| Shared UI         | layout.tsx contains navigation. forms.tsx contains Editor, RecordEditor, fields and delete confirmation. Sections and overview share SectionTable. |
| Appearance        | resources/css/campus.css contains portal colors, form styles, table layout and responsive rules.                                                   |
| Tests             | tests/Feature covers access, account import, authentication, calendars, section membership and curriculum settings.                                |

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

The local mailer writes reset links to the Laravel log. Set up a school-approved mail transport and the correct APP_URL before issuing real accounts. Use HTTPS, disable debug mode, verify backups and restore procedures, and test access controls and load with synthetic records on the target database. Remove demo data by deploying a fresh, separately provisioned database. Lessons, XP, AI and parent accounts are outside Phase 1.
