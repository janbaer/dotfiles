# Infra root-cause debugging

For a live infrastructure or system problem (servers, Kubernetes, NixOS, services, configs). Code bugs follow the test-first approach in `coding-discipline.md`.

1. **What changed?** Ask Jan what he changed in the last days, including things that seem unrelated. Ask "what did you change", not "what could be related": he filters the answer otherwise. Then look yourself: `git log` of the affected repos, creation dates of Docker networks and containers, firmware, uptime. Ask the project's peer session if one runs. Every change near the start of the problem becomes its own hypothesis.
2. **Hypotheses.** State the competing hypotheses before touching anything. For each, name the cheapest read-only command that would disprove it.
3. **Disprove.** Run those commands first, cheapest first, and report which hypotheses survive. Only then propose a change.

Example: a VPN problem was searched for hours in firewall, DNS and client. The cause was a Caddy switch three days earlier, whose new Docker network overlapped the VPN range. Nobody had asked what changed.
