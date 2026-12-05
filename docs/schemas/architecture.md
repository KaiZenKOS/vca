# Architecture fonctionnelle

```mermaid
flowchart LR
    subgraph A[Usine A]
        SA[1. Sense<br/>Trouver] --> IA[2. Insight<br/>Comprendre] --> AA[3. Act<br/>Agir]
        AA --> EA[4. Antibody Engine<br/>Apprendre]
    end
    subgraph B[Usine B]
        SB[1. Sense] --> IB[2. Insight] --> AB[3. Act]
        EB[4. Antibody Engine] --> IB
    end
    EA -->|anticorps validé| EB
```

L'usine A résout un problème. L'Antibody Engine de l'usine A crée un anticorps. L'usine B reçoit cet anticorps. Le module Insight de l'usine B détecte le même problème avant qu'il arrive.
