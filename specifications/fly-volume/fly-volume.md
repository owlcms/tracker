# Persistent Plugins Folder on fly.io

Status: December 2026. Feasibility assessment: nothing is implemented. Points marked *unconfirmed* need the
[test](#test-before-implementing). See [Sidecar Tracker and Drop-in Plugins](../sidecar/sidecar.md) for the folders.

## Goal

A Tracker on fly.io keeps the plugins uploaded by its user across restarts and redeployments. The storage is deleted
together with the Tracker, so that it stops being billed.

## Scope

- One volume per Tracker app. A fly.io volume belongs to a single app.
- The volume holds `plugins/`: the user's plugins, extensions, templates and saved settings.
- `cache/` is not on the volume: owlcms sends those files again.
- Trackers already deployed are not considered.

## Assessment

Feasible. The only change needed in Tracker itself is to the container image, for the
[mount permissions](#mount-permissions).

## Volume

| Item | Value |
|---|---|
| mount point | `/app/plugins` |
| size | 1 GB, the default. A volume can be extended but not shrunk |
| region | the region of the machine |
| scheduled snapshots | off |
| machines | one, as already required by Tracker |

The volume is declared in a `[[mounts]]` section of the `tracker.toml` of the cloud application. The first deployment is
expected to create it (*unconfirmed*).

## Mount permissions

The Tracker image runs as the `nodejs` user (uid 1001). fly.io does not document who owns a mounted volume; it is
expected to be `root` (*unconfirmed*), in which case Tracker could not write to `/app/plugins`.

The image must not depend on the answer:

1. The container starts as `root`.
2. A startup script gives `/app/plugins` to `nodejs`.
3. The script switches to `nodejs` (with `su-exec`) and starts Tracker.

The alternative is to run Tracker as `root`. It is simpler, but removes a protection from a server that accepts uploaded
plugins.

Files already in the image under `/app/plugins` are expected to be hidden by the mount (*unconfirmed*). The image puts
nothing there.

## Deletion

Deleting a Tracker in the cloud application:

1. warns that the uploaded plugins are deleted too;
2. stops and removes the machine, since an attached volume cannot be destroyed;
3. destroys the volume (`fly volumes destroy`);
4. destroys the app.

The volume is destroyed explicitly because the fly.io documentation does not say that destroying an app destroys its
volumes. A destroyed volume cannot be recovered, except from a snapshot.

Destroying the volume of a Tracker that is kept is not planned. To erase the uploaded plugins, deleting the files from
Tracker would be simpler.

## Cost

Prices read in December 2026 on [fly.io](https://docs.fly.io/about/pricing):

- volume: $0.15 per GB per month, prorated by the hour, also while the machine is stopped. 1 GB costs about 1.5 cents
  for 3 days and 15 cents for a month;
- snapshots: $0.08 per GB per month, the first 10 GB of each month free.

## Test before implementing

With a throwaway Tracker app:

1. deploy with the volume, and check that the volume is created;
2. check the owner of `/app/plugins`;
3. upload a plugin, redeploy, and check that it is still there;
4. destroy the app without destroying the volume first, and check whether the volume remains.
