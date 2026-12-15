# Triage Labels

The skills speak in terms of six canonical triage roles. This file maps those roles to the actual label strings used in this repo's issue tracker.

| Label in mattpocock/skills | Label in our tracker | Meaning                                  |
| -------------------------- | -------------------- | ---------------------------------------- |
| `needs-triage`             | `needs-triage`       | Maintainer needs to evaluate this issue  |
| `needs-info`               | `needs-info`         | Waiting on reporter for more information |
| `ready-for-agent`          | `ready-for-agent`    | Fully specified, ready for an AFK agent  |
| `ready-for-human`          | `ready-for-human`    | Requires human implementation            |
| `wontfix`                  | `wontfix`            | Will not be actioned                     |
| `ready-for-runner`         | `ready-for-runner`   | An agent does it on the host, outside a Sandcastle sandbox |

When a skill mentions a role (e.g. "apply the AFK-ready triage label"), use the corresponding label string from this table.

Edit the right-hand column to match whatever vocabulary you actually use.

- An agent starts a `ready-for-runner` ticket on the host without asking the owner first and follows that repo's own rules; `ready-for-human` is only for what the owner alone can do (decisions, irreversible steps).
- A ticket gets `ready-for-runner` instead of `ready-for-agent` when its task must run outside the Sandcastle sandbox.
- Before labelling a ticket `ready-for-runner`, check each step runs on today's base: every model, flag, file and value it names is one the code accepts. A step the code refuses becomes a `ready-for-agent` ticket first.
