# Diagramme de séquence : Prise d'un ticket

```mermaid
sequenceDiagram
    autonumber
    actor P as Patient
    participant FE as Frontend React
    participant API as Routes FastAPI
    participant SVC as TicketService
    participant EST as EstimationService
    participant DB as PostgreSQL
    participant QR as Générateur QR Code

    P->>FE: Choisit la journée et le motif, clique sur "Prendre un ticket"
    FE->>API: POST /api/tickets (journee_id, motif_id) + JWT
    API->>API: Vérifier le JWT, le rôle PATIENT et le schéma Pydantic

    alt JWT invalide ou expiré
        API-->>FE: 401 Unauthorized
        FE-->>P: Redirection vers la page de connexion
    else Données invalides
        API-->>FE: 422 Unprocessable Entity
        FE-->>P: Affiche les erreurs du formulaire
    else Requête valide
        API->>SVC: creer_ticket(patient_id, journee_id, motif_id)
        SVC->>DB: Lire la journée, le motif et le ticket actif du patient
        DB-->>SVC: Données

        alt Journée introuvable
            SVC-->>API: JourneeIntrouvableError
            API-->>FE: 404 Not Found
            FE-->>P: Message "Journée inexistante"
        else Journée clôturée ou patient déjà en file
            SVC-->>API: RegleMetierError
            API-->>FE: 409 Conflict
            FE-->>P: Message explicite (journée close ou ticket déjà pris)
        else Règles métier respectées
            SVC->>DB: BEGIN puis SELECT journée FOR UPDATE (verrou)

            alt Motif = Urgence
                SVC->>DB: INSERT ticket (EN_ATTENTE, priorité URGENCE)
                Note over SVC,DB: Position = juste après le patient en cours, avant tous les patients normaux
            else Motif normal (Contrôle ou Consultation)
                SVC->>DB: INSERT ticket (EN_ATTENTE, priorité NORMALE)
                Note over SVC,DB: Position = fin de file
            end

            SVC->>EST: recalculer_cascade(journee_id)
            EST->>DB: SELECT tickets actifs ORDER BY priorité, numéro d'arrivée
            DB-->>EST: Liste ordonnée
            EST->>EST: Cumuler les durées standard (Contrôle 10 min, Consultation 20 min)
            EST->>DB: UPDATE heure_estimee des tickets impactés
            EST-->>SVC: Nouvelles heures estimées

            alt Erreur SQL ou conflit de concurrence
                SVC->>DB: ROLLBACK
                SVC-->>API: ErreurTechniqueError
                API-->>FE: 503 Service Unavailable
                FE-->>P: Message "Réessayez dans un instant"
            else Transaction réussie
                SVC->>DB: COMMIT
                SVC->>QR: generer_qr(code_ticket)

                opt Échec de génération du QR
                    QR-->>SVC: Exception
                    Note over SVC: Le ticket reste valide, le QR sera régénéré côté client
                end

                QR-->>SVC: Image QR en base64
                SVC-->>API: Ticket + heure estimée + QR
                API-->>FE: 201 Created
                FE-->>P: Affiche le ticket, le QR et l'heure estimée de passage
            end
        end
    end
```
