```mermaid
stateDiagram-v2
    [*] --> EN_ATTENTE
    EN_ATTENTE --> APPELE
    APPELE --> EN_CONSULTATION
    EN_CONSULTATION --> TERMINE
    APPELE --> ABSENT
```
