# Diagramme d'activité : Recalcul en cascade des heures estimées

```mermaid
flowchart TD
    S(["● Début"]) --> EV{"Événement déclencheur ?"}

    EV -->|"Ticket normal créé"| A1["Insérer le ticket en fin de file"]
    EV -->|"Urgence créée"| A2["Insérer le ticket en tête de file<br/>(après le patient en consultation)"]
    EV -->|"Patient absent"| A3["Passer le ticket à ABSENT<br/>et le retirer de la file active"]
    EV -->|"Consultation plus longue ou plus courte"| A4["Enregistrer la durée réelle<br/>de la consultation en cours"]

    A1 --> B
    A2 --> B
    A3 --> B
    A4 --> B

    B["Charger les tickets actifs de la journée<br/>(EN_ATTENTE, APPELE, EN_CONSULTATION)"]
    B --> C["Trier : urgences d'abord,<br/>puis ordre d'arrivée"]
    C --> D{"Un patient est-il<br/>EN_CONSULTATION ?"}

    D -->|"Oui"| E["heure_ref = max(maintenant, début + durée prévue)"]
    D -->|"Non"| F["heure_ref = maintenant"]

    E --> G{"Reste-t-il un ticket<br/>à traiter ?"}
    F --> G

    G -->|"Oui"| H["Prendre le ticket suivant"]
    H --> I["heure_estimee = heure_ref"]
    I --> J["heure_ref = heure_ref + durée standard du motif<br/>(Contrôle 10 min, Consultation 20 min)"]
    J --> G

    G -->|"Non"| N{"Dernière estimation<br/>après la fin de journée ?"}
    N -->|"Oui"| O["Signaler le dépassement d'horaires<br/>à la secrétaire"]
    N -->|"Non"| P
    O --> P["Enregistrer les heures estimées<br/>en base (transaction)"]

    P --> Q["Diffuser la mise à jour<br/>au tableau de bord"]
    Q --> Z(["◉ Fin"])
```
