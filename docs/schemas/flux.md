# Flux données / humain / machine

```mermaid
flowchart LR
    M[Machines / automates] -->|données capteurs| S[SYNESIS]
    S -->|alertes + suggestions| H[Humains]
    H -->|questions + validation| S
    H -->|action validée| M
    S <-->|anticorps| N[Autres usines]
```

1. Les machines envoient leurs données à SYNESIS.
2. SYNESIS envoie des alertes et des suggestions aux humains.
3. Les humains posent des questions. Ils valident ou refusent les suggestions.
4. Seul un humain applique l'action sur les machines. SYNESIS n'écrit jamais dans un automate.
5. SYNESIS partage les anticorps avec les autres usines. Les données restent locales.
