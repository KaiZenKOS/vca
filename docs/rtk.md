# Quête annexe RTK (Rust Token Killer)

RTK est le proxy CLI du partenaire : il filtre la sortie des commandes (git, grep, ls, tests…) avant qu’elle arrive dans le contexte de l’IA. Dépôt : github.com/rtk-ai/rtk.

## Installation sur le PC de l’équipe (dimanche 6 décembre, 10:50)

- Version : `rtk 0.49.0`, compilée depuis le dépôt officiel.
- RTK demande Rust 1.91 (édition 2024). Le PC avait Rust 1.79, et le Rust de Chocolatey (cible GNU) passait avant rustup dans le PATH. Nous avons donc installé Rust 1.91 (cible MSVC) à côté, sans changer la version par défaut :

```bash
rustup toolchain install 1.91.0 --profile minimal
T=~/.rustup/toolchains/1.91.0-x86_64-pc-windows-msvc/bin
PATH="$T:$PATH" RUSTC="$T/rustc.exe" "$T/cargo.exe" install --git https://github.com/rtk-ai/rtk rtk --locked
rtk gain   # doit montrer le tableau des gains (et pas « command not found »)
```

Attention : `cargo install rtk` (crates.io) installe un autre paquet. Utilisez l’URL git.

## Utilisation

Préfixer les commandes : `rtk git status`, `rtk git log -n 5`, `rtk git diff`, `rtk grep "motif" fichier`, `rtk ls demo/assets`, `rtk test node engine/test/scenarios.test.mjs`.

`rtk init -g` installe un hook global dans Claude Code : chaque commande passe ensuite par RTK, sans préfixe. **Fait le dimanche 6 décembre à 11:20**, avec l’accord du propriétaire du PC (`rtk init -g --auto-patch`) :

- `~/.claude/settings.json` : un hook `PreToolUse` sur `Bash` qui lance `rtk hook claude` (copie de l’ancien fichier : `settings.json.bak`) ;
- `~/.claude/RTK.md` et une ligne `@RTK.md` dans `~/.claude/CLAUDE.md` ;
- contrôle : `rtk init --show` montre `[ok] Hook` ; un appel test du hook change `git status` en `rtk git status`.

Le hook marche dans les sessions Claude Code ouvertes **après** l’installation. Pour l’enlever : `rtk init -g --uninstall`.

## Résultat mesuré (`rtk gain`, 10:56)

Premiers essais sur le dépôt, sans hook (commandes lancées à la main) :

| Mesure | Valeur |
|---|---|
| Commandes | 16 |
| Tokens en entrée | 9 800 |
| Tokens en sortie | 8 100 |
| Tokens économisés | 1 700 (17,7 %) |
| Meilleurs gains | `rtk git log -n 20` (−46 %), `rtk ls` (−82 %), `rtk git status` (−76 %) |
| Pas de gain | `rtk test` sur un script qui écrit une seule ligne, `git diff` d’un petit fichier |

Ce sont des petits nombres : la mesure commence à 10:50. Avec le hook (installé à 11:20), toutes les commandes de l’agent passent par RTK et le total monte. Relancer `rtk gain` juste avant la battle pour avoir le vrai nombre.

## Pour le jury

1. Ouvrir un terminal et lancer `rtk gain` : le tableau montre le nombre de commandes, les tokens économisés et le pourcentage.
2. Montrer une commande avant et après : `git log -n 20` puis `rtk git log -n 20`.
3. Dire le vrai nombre du tableau à ce moment. Ne pas arrondir vers le haut.
