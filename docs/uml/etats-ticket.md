# Diagramme états-transitions : cycle de vie d'un ticket

```mermaid
stateDiagram-v2
    direction LR
    [*] --> EN_ATTENTE : création du ticket
    EN_ATTENTE --> APPELE : appeler()
    APPELE --> EN_CONSULTATION : démarrer()
    APPELE --> ABSENT : marquer_absent()
    EN_CONSULTATION --> TERMINE : terminer()
    TERMINE --> [*]
    ABSENT --> [*]
```
