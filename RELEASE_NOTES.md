# Imperium Panel 0.5.0-beta.2.1

Nothing changed in the panel itself. It has a new number so that it matches the API, which has a security fix. Update both together, the installer does this.

## Upgrade

Update the panel first, then every node, by running the installer again on each machine:

```sh
curl -fsSL https://rcon.sh | sudo sh
```

It backs up the database before it changes anything.
