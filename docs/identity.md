# Not Pterodactyl

Players and hosts coming from Pterodactyl should find their way around straight away: the same jobs are still there, with plain names. But the panel must not read as a reskin. The biggest tell today is structure, not colour: one sidebar tab per Pterodactyl tab, in the same order and with the same names.

## Structure
The server sidebar groups pages by job, not by Pterodactyl tab:
- **Overview:** live status, the stats, recent activity and quick actions. The console is still one click away.
- **Console**
- **Files**
- **Content:** Plugins, Mods, Modpacks, Versions and Worlds, as tabs inside one section.
- **Players**
- **Backups**
- **Automation:** Schedules, plus later restart-on-crash rules and webhooks.
- **Settings:** one page with a left sub-nav: General, Startup, Network, Databases, Access (people), SFTP and Danger zone.
- **Activity**

Pterodactyl's Startup, Network, Databases, Users and Settings tabs become sections of Settings. They are no longer top-level pages.

## Things only we do
- **A console you can pull up anywhere.** A slim bar at the bottom of every server page shows the last log line and a command input, and it expands into a sheet. Pterodactyl locks the console to one page.
- **Overview first.** You land on a summary page, not a raw terminal.
- **Content is one place.** Installing a plugin, a mod, a modpack, a world or a version all feel the same.
- **Our own words:**

  | Pterodactyl | Ours |
  | --- | --- |
  | Allocations | Ports |
  | Subusers | People |
  | Eggs | Templates |
  | Nests | Games |
  | Wings | Node |
  | Startup variables | Settings |

- **Inline changes.** Edit in place with an undo toast, instead of a modal for every action.

## Keep familiar
- Power controls top right, and the file manager's basic layout.
- The SFTP details, backups list and schedule concepts.
