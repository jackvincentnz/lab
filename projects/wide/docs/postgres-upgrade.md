# Postgres upgrades

Postgres cannot open a data directory that an older major version wrote, and its image refuses to
start a new major on a volume that holds an older major's data. So
[`docker-compose.yml`](../docker-compose.yml) gives each major its own volume, named after it, such
as `wide_wide-db-19`, and a major bump renames the volume. After the bump the service starts
Postgres on a new, empty volume and leaves the old volume as it was. If the old major's container is
still running, the service uses it instead. Move the records with the steps below. The old volume
then stays as a rollback.

## Move the data

Run these commands in zsh from the repository root, on a checkout that has the bump, with Docker
running.

1. Stop the WIDE service, so that nothing writes during the move.

2. Set the old major's image, volume and mount from the `docker-compose.yml` before the bump, and
   the new volume from the current one. The values below are for a move from Postgres 17, whose
   image mounts the volume at `/var/lib/postgresql/data`; from Postgres 18 the mount is
   `/var/lib/postgresql`.

   ```zsh
   old_image=postgres:17.12@sha256:97fb53376be3e4fb1a8a61421daa69dcc3bf2fa39bda3259f5245f9a455af1a9
   old_volume=wide_wide-db
   old_mount=/var/lib/postgresql/data
   new_volume=wide_wide-db-19
   dump=$HOME/wide-postgres-upgrade.sql
   compose=(docker compose -f projects/wide/docker-compose.yml)
   ```

   Keep the dump outside the repository, so that real records are never committed.

3. Stop the old major's container, which the service leaves running when it found it already
   running. Then check that the old volume exists and that no container uses it. The last command
   prints nothing when the volume is free:

   ```zsh
   $compose stop
   docker volume inspect --format '{{.Name}}' $old_volume
   docker ps --filter volume=$old_volume --format '{{.Names}}'
   ```

4. Start the old major on the old volume, without a published port, and dump the database:

   ```zsh
   docker run --detach --name wide-postgres-old --volume $old_volume:$old_mount $old_image
   until docker exec wide-postgres-old pg_isready -U wide -d wide; do sleep 1; done
   docker exec wide-postgres-old pg_dump -U wide -d wide > $dump
   ```

5. Start the new major on its volume, without the service:

   ```zsh
   $compose up --detach --wait postgres
   $compose exec -T postgres psql -U wide -d wide -c '\dt'
   ```

   The second command prints `Did not find any tables.` when the database is empty. If the
   service already ran on the new major, it holds a schema the restore would clash with. When
   nothing in it is needed, remove it and start again:

   ```zsh
   $compose down
   docker volume rm $new_volume
   $compose up --detach --wait postgres
   ```

6. Restore the dump in one transaction, which stops at the first error:

   ```zsh
   $compose exec -T postgres psql -U wide -d wide --set ON_ERROR_STOP=1 --single-transaction < $dump
   ```

7. Compare the row count of every table in both databases. The last line prints only when they
   match:

   ```zsh
   count_rows="select table_name, (xpath('/row/n/text()', query_to_xml(format('select count(*) as n from %I', table_name), false, true, '')))[1] from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE' order by table_name"
   diff <(docker exec wide-postgres-old psql -U wide -d wide -At -c $count_rows) \
     <($compose exec -T postgres psql -U wide -d wide -At -c $count_rows) && echo 'Row counts match.'
   ```

8. Stop and remove the old major's container. Its volume stays:

   ```zsh
   docker stop wide-postgres-old && docker rm wide-postgres-old
   ```

9. Start WIDE as usual. Flyway validates the restored migration history at startup. Then delete
   the dump:

   ```zsh
   rm $dump
   ```

## Roll back

Stop the WIDE service and remove its container, which keeps both volumes:

```zsh
docker compose -f projects/wide/docker-compose.yml down
```

Then start WIDE from a checkout of the commit before the bump. It recreates the container on the old
major and the old volume. Records saved after the move exist only in the new volume.

When you no longer need the rollback, remove the old volume with `docker volume rm`.
