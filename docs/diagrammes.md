# Diagrammes UML : DZ-MedQueue

## Diagramme états-transitions (cycle de vie d'un ticket)

```mermaid
stateDiagram-v2
    direction LR
    [*] --> EN_ATTENTE
    EN_ATTENTE --> APPELE : appeler()
    APPELE --> EN_CONSULTATION : démarrer()
    APPELE --> ABSENT : marquer_absent()
    EN_CONSULTATION --> TERMINE : terminer()
    TERMINE --> [*]
    ABSENT --> [*]

    classDef etat fill:#A0BFF0,stroke:#000,color:#000
    class EN_ATTENTE,APPELE,EN_CONSULTATION,TERMINE,ABSENT etat
```

## Diagramme de cas d'utilisation

```mermaid
flowchart LR
    PAT(["Patient"])
    SEC(["Secrétaire"])
    MED(["Médecin"])

    subgraph SYS["Système DZ-MedQueue"]
        direction TB
        UC1(["Créer une journée"])
        UC2(["Importer CSV spécialités"])
        UC3(["Insérer une urgence"])
        UC4(["Marquer un patient absent"])
        UC5(["S'authentifier"])
        UC6(["Prendre un ticket (QR)"])
        UC7(["Suivre l'heure estimée"])
        UC8(["Appeler le patient suivant"])
        UC9(["Gérer la consultation"])
        UC10(["Tableau de bord temps réel"])
    end

    PAT --- UC5
    PAT --- UC6
    PAT --- UC7

    SEC --- UC1
    SEC --- UC2
    SEC --- UC3
    SEC --- UC4
    SEC --- UC5
    SEC --- UC8
    SEC --- UC10

    MED --- UC5
    MED --- UC8
    MED --- UC9
    MED --- UC10

    classDef uc fill:#A0BFF0,stroke:#000,color:#000
    classDef actor fill:#ffffff,stroke:#000,color:#000
    class UC1,UC2,UC3,UC4,UC5,UC6,UC7,UC8,UC9,UC10 uc
    class PAT,SEC,MED actor
```
