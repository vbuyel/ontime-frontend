# Window dependencies and Tilda candidates

Full dependency map of OnTime windows. **Only marketing/discovery surfaces are realistic Tilda substitutes** — everything else is session-, role-, or API-bound.

```mermaid
flowchart TB
  subgraph GATE["Shell gate"]
    SHELL["Shell"]
    GUEST["GuestShell"]
    CLIENT["ClientShell"]
    SIDE["SideShell + SideAside + mobile drawer"]
    SHELL --> GUEST
    SHELL --> CLIENT
    SHELL --> SIDE
  end

  ROOT["/ → redirect"] --> CAT

  subgraph PUBLIC["Public / guest discovery"]
    CAT["/catalog"]
    SF["/b/:orgId storefront"]
    MASTER["/b/:orgId/masters/:id"]
    NF["* NotFound"]
    CAT --> SF --> MASTER
    CAT -.->|"book CTA"| BOOK
    SF -.->|"book CTA"| BOOK
    MASTER -.->|"book CTA"| BOOK
  end

  subgraph AUTH["Auth cluster"]
    LOGIN["/login"]
    REG["/register"]
    REGI["/register/individual"]
    REGB["/register/business"]
    FORGOT["/forgot-password"]
    RESET["/reset-password"]
    INVITE["/accept-invitation"]
    CONFIRM["/confirm-email"]
    LOGIN <--> REG
    LOGIN <--> REGI
    LOGIN <--> REGB
    LOGIN --> FORGOT --> RESET
    INVITE --> LOGIN
    CONFIRM --> LOGIN
  end

  CAT -.->|"need account"| LOGIN
  LOGIN -->|"customer"| VISITS
  LOGIN -->|"staff"| WORK
  LOGIN -->|"admin"| MANAGE
  INVITE -->|"staff"| WORK
  REGB --> MANAGE

  subgraph CUSTOMER["Customer"]
    VISITS["/visits"]
    VISIT["/visits/:id"]
    RESCHED["/visits/:id/reschedule"]
    BOOK["/book wizard"]
    AI["/ai"]
    CAMERA["popup /ai/camera"]
    VISITS --> VISIT
    VISIT --> RESCHED
    BOOK -->|"done"| VISIT
    AI --> CAMERA
    AI -->|"Stripe"| AI
    CLIENT --- VISITS
    CLIENT --- CAT
    CLIENT --- AI
    CLIENT --- SETTINGS
  end

  subgraph STAFF["Staff"]
    WORK["/work"]
    PORT["/work/portfolio"]
    WORK --> VISIT
    WORK --> BOOK
    PORT --> MASTER
    SIDE --- WORK
    SIDE --- CLIENTS
    SIDE --- PORT
    SIDE --- SETTINGS
  end

  subgraph ADMIN["Admin"]
    MANAGE["/manage"]
    SCHED["/manage/schedule"]
    SVCS["/manage/services"]
    TEAM["/manage/team"]
    MEMBER["/manage/team/:id"]
    ANALYTICS["/manage/analytics"]
    BILLING["/manage/billing"]
    MANAGE --> SCHED
    MANAGE --> SVCS
    MANAGE --> TEAM --> MEMBER
    MANAGE --> ANALYTICS
    MANAGE --> BILLING
    MANAGE --> BOOK
    SCHED --> BOOK
    SCHED --> VISIT
    SIDE --- MANAGE
  end

  subgraph SHARED["Shared staff/admin"]
    CLIENTS["/clients"]
    CLIENT_ID["/clients/:id"]
    CLIENTS --> CLIENT_ID --> BOOK
  end

  SETTINGS["/settings tabs"]
  SETTINGS -->|"OAuth"| SETTINGS

  subgraph DIALOGS["Overlays on pages"]
    D1["Service filter"]
    D2["Client create/edit/delete"]
    D3["Service create/edit/delete"]
    D4["Master create/delete"]
    D5["Visit cancel / review"]
    D6["Account / org / calendar confirm"]
  end

  CAT --- D1
  SF --- D1
  BOOK --- D1
  BOOK --- D2
  CLIENTS --- D2
  CLIENT_ID --- D2
  SVCS --- D3
  TEAM --- D4
  MEMBER --- D4
  VISIT --- D5
  SETTINGS --- D6

  classDef tilda fill:#d4edda,stroke:#2d6a4f,color:#111
  classDef hybrid fill:#fff3cd,stroke:#856404,color:#111
  classDef app fill:#e9ecef,stroke:#495057,color:#111

  class CAT,SF,MASTER tilda
  class AI hybrid
  class CAMERA,BOOK,VISIT,VISITS,RESCHED,WORK,PORT,CLIENTS,CLIENT_ID,MANAGE,SCHED,SVCS,TEAM,MEMBER,ANALYTICS,BILLING,SETTINGS,LOGIN,REG,REGB,FORGOT,RESET,INVITE,CONFIRM,NF,D1,D2,D3,D4,D5,D6 app
```

## Tilda substitution

| Surface | Verdict | Notes |
|---------|---------|--------|
| **New landing at `/`** | Best fit | Today `/` only redirects to catalog — natural Tilda home with CTAs into app |
| **`/ai` hero + discover** | Partial | Marketing story → Tilda; keep studio CTA, Stripe, camera popup in React |
| **`/catalog`, `/b/*`, master** | Possible chrome only | Public discovery look can be Tilda; filters, live data, book deep-links stay in app |
| **Auth, book, visits, work, manage, settings, dialogs, AI camera** | Do not substitute | Session, roles, API, payments, camera snapshot (no WebSocket) |

**Practical split:** Tilda owns brand/marketing entry; React keeps everything after “sign in / book / open camera.”
