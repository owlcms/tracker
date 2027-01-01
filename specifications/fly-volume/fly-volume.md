# Persistent Files on fly.io

Status: January 2027. Feasibility assessment: nothing is implemented, and the storage is not chosen (see [Open points](#open-points)). Points marked *unconfirmed* need the
[test](#test-before-implementing). See [Sidecar Tracker and Drop-in Plugins](../sidecar/sidecar.md) for the folders.

## Goal

A Tracker on fly.io keeps the files of its user across restarts and redeployments: the plugins, the saved settings and the themes. The storage is deleted
together with the Tracker, so that it stops being billed.

Today, all of this is lost each time the machine stops, which fly.io does when nobody uses Tracker.

Two kinds of storage are possible: a [volume](#volume), or the [database of OWLCMS](#option-the-database-of-owlcms).

## Scope

- What is kept: `plugins/`, with the plugins and extensions of the user, and `settings/`, with the saved settings, the uploaded files and the themes.
- `cache/` is not kept: owlcms sends those files again.
- With a volume, there is one for each Tracker app. A fly.io volume belongs to a single app.
- Trackers already deployed are not considered.

## Assessment

Feasible. With a volume, the only change needed in Tracker to keep the files is to the container image, for the
[mount permissions](#mount-permissions). Uploading files needs the [control panel token](#control-panel-token) with both kinds of storage.

## Volume

| Item | Value |
|---|---|
| mount point | `/app/data` (*proposed*), with `plugins/` and `settings/` in it. `/app/plugins` and `/app/settings` are links to them, because a machine has a single volume |
| size | 1 GB, the default. A volume can be extended but not shrunk |
| region | the region of the machine |
| scheduled snapshots | off |
| machines | one, as already required by Tracker |

The volume is declared in a `[[mounts]]` section of the `tracker.toml` of the cloud application. The first deployment is
expected to create it (*unconfirmed*).

## Mount permissions

The Tracker image runs as the `nodejs` user (uid 1001). fly.io does not document who owns a mounted volume; it is
expected to be `root` (*unconfirmed*), in which case Tracker could not write to `/app/data`.

The image must not depend on the answer:

1. The container starts as `root`.
2. A startup script creates the two folders in `/app/data` when they are missing, and gives them to `nodejs`.
3. The script switches to `nodejs` (with `su-exec`) and starts Tracker.

The alternative is to run Tracker as `root`. It is simpler, but removes a protection from a server that accepts uploaded
plugins.

Without a volume, the links must still lead to folders that Tracker can write to: the image has an empty `/app/data/plugins` and `/app/data/settings`.

## Option: the database of OWLCMS

Instead of a volume, a Tracker in the cloud could keep its files in the database of the OWLCMS it is connected to. Only the cloud
is concerned: on a computer, OWLCMS normally uses an H2 database that Tracker cannot share, and Tracker keeps its files in folders.

What exists today (checked in January 2027): `createOwlcms.sh` creates a Postgres app named `<app>-db`, with a 1 GB volume, and gives
OWLCMS the connection in the secret `DATABASE_URL`. Tracker has no connection to a database, and no driver for one.

| | Volume | Database of OWLCMS |
|---|---|---|
| extra storage to create, pay and delete | one volume per Tracker | none |
| mount permissions | to be solved in the image | not applicable |
| Tracker not connected to an OWLCMS in the cloud | works | no storage |
| several Trackers for one OWLCMS | each has its own files | can share the same themes |
| large videos | limited by the volume of the Tracker | take space from the competition database |
| change in Tracker | container image only | driver, and copying to and from the database |
| risk for the competition data | none | to be prevented, see below |

### How it would work

1. The folders remain what Tracker uses. The database is a copy of them: one table with the path, the content and the date of each
   file. The scoreboards, themes and plugins do not change.
2. When it starts, Tracker copies the files from the database to its folders, before it answers requests.
3. When a file is saved, uploaded or deleted from a page of Tracker, the change is also made in the database. If that fails, the page
   says that the change will be lost at the next restart.
4. The table holds all of `settings/`, not only the themes: a restart also loses the saved settings and the copies made with
   **Copy As New**. Uploaded plugins can be kept in the same way.
5. Without a connection to a database, Tracker works as it does now.

### Protecting the competition data

- The tables of Tracker are in a schema of their own. OWLCMS creates, updates and resets only its own tables, so a reset of the
  competition is expected to leave the themes in place (*unconfirmed*).
- Tracker gets a database user limited to that schema, not the `DATABASE_URL` of OWLCMS, which gives access to everything. This
  matters because Tracker runs the plugins uploaded by its user.
- The size of the files is limited, because a full database would stop the competition. The limit is to be decided; large videos may
  have to stay out.

### In the cloud application

1. Connecting a Tracker to an OWLCMS (`configureTrackerConnection`) also creates the schema and the limited user, and gives the
   connection to the Tracker in a secret. Disconnecting removes the secret.
2. Both apps must be able to reach the database on the private network of fly.io, which requires the same organization
   (*unconfirmed* for apps created separately).

### Consequences

- Stopping OWLCMS in the cloud application also stops its database, whereas a Tracker starts by itself when a page is opened. Tracker
  must then start without its themes, say so, and read them when the database is back.
- Deleting the Tracker leaves its files in the database. Deleting the database with OWLCMS deletes the themes.
- The themes are not in the export of the OWLCMS database. Moving to another OWLCMS requires a download and an upload.
- Uploading still requires the [control panel token](#control-panel-token).

### Recommendation

Prefer the database if the Trackers in the cloud are always connected to an OWLCMS in the cloud: there is no storage to create, pay or
delete. Keep the volume if a Tracker alone in the cloud, receiving from an OWLCMS at the competition site, must also keep its files.

## Control panel token

Today, the actions of the home page of Tracker ask for no password. In the cloud, anyone who has the address can use them. Uploading
themes, settings or plugins must not be possible there without the control panel token.

OWLCMS already has this token, in `OWLCMS_CONTROLPANELTOKEN`. Tracker does not receive it (checked in January 2027):

| Tracker | Started by | What it receives now |
|---|---|---|
| in the cloud | the cloud application | `OWLCMS_UPDATEKEY`, if it was connected to an OWLCMS |
| built-in | the control panel, with OWLCMS | `OWLCMS_UPDATEKEY`, new at each start and not shown to anyone |
| separate | the control panel | `OWLCMS_UPDATEKEY`, if a shared key was set |

`OWLCMS_UPDATEKEY` is not a replacement: it is for the connection between the programs, and is not meant to be typed by a user.

### In the cloud application

1. A Tracker app gets a token of its own when it is created, or when it is deployed again without one, as an OWLCMS app does:
   the secret `OWLCMS_CONTROLPANELTOKEN`, and the marker secret `CPTOKEN_<token>` from which it can be shown again. In
   `FlyCtlCommands.java`, `appCreate` and `appDeploy` do this only for `AppType.OWLCMS`.
2. The user can copy the token of a Tracker, and replace it, in the same way as for OWLCMS.

### In Tracker

1. Uploading and downloading ask for the token. It is compared on the server, and never written in the logs or put in an address.
2. Repeated wrong tokens are slowed down.
3. In the cloud without a token, these actions are refused, and the page says why. Tracker knows that it is in the cloud from
   `FLY_APP_NAME`.
4. The other actions that change something (saving settings, creating and deleting copies, new themes) have the same risk in the cloud: see
   [Open points](#open-points).

### In the control panel

The built-in and separate Trackers are on the network of the competition, and their `settings` folder can be reached directly on the computer. Whether they
also receive the token is an [open point](#open-points).

Until this is done, Tracker has no upload or download of themes.

## Deletion

With a volume, deleting a Tracker in the cloud application:

1. warns that the plugins, settings and themes are deleted too;
2. stops and removes the machine, since an attached volume cannot be destroyed;
3. destroys the volume (`fly volumes destroy`);
4. destroys the app.

The volume is destroyed explicitly because the fly.io documentation does not say that destroying an app destroys its
volumes. A destroyed volume cannot be recovered, except from a snapshot.

Destroying the volume of a Tracker that is kept is not planned. To erase its files, deleting them from
Tracker would be simpler.

## Cost

Prices read in December 2026 on [fly.io](https://docs.fly.io/about/pricing):

- volume: $0.15 per GB per month, prorated by the hour, also while the machine is stopped. 1 GB costs about 1.5 cents
  for 3 days and 15 cents for a month;
- snapshots: $0.08 per GB per month, the first 10 GB of each month free.

## Open points

1. **Storage:** the volume or the database of OWLCMS. It depends on whether a Tracker alone in the cloud, receiving from an OWLCMS at the competition site, must keep its files.
2. **Token for the other actions:** whether saving settings, creating and deleting copies, and making a theme also ask for the token in the cloud.
3. **Token on a computer:** whether the control panel gives it to the built-in and separate Trackers, so that a theme can be uploaded from another computer.
4. **With the database:** the limit on the size of the files, and whether several Trackers connected to one OWLCMS share their themes only, or also their settings.

## Test before implementing

With a throwaway Tracker app:

1. deploy with the volume, and check that the volume is created;
2. check the owner of `/app/data`, and that Tracker reads and writes through the two links;
3. save a setting and add a plugin, redeploy, and check that both are still there;
4. destroy the app without destroying the volume first, and check whether the volume remains.

For the database option, with a throwaway OWLCMS and Tracker:

1. connect from the Tracker app to the database app of OWLCMS;
2. create the schema and the limited user, and check that this user cannot read the tables of OWLCMS;
3. reset the OWLCMS database, and check that the files of Tracker are still there.
