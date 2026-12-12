# Who will interact with this data?

Potentially all three—doctors, testers, and government officials—but **they need different views, and the dataset does not confirm who the hackathon’s intended user is**.

Based on its structure and the research, these are the likely users:

| User | What they would do with the data |
|---|---|
| **Researchers and trial coordinators** | Compare PoCT with laboratory results, investigate discordance, review protocol deviations, analyse rollout and treatment timing |
| **Nurses, Aboriginal Health Workers, and testing staff** | Connect samples to visits, check instrument results, identify repeats or unresolved tests, record treatment and follow-up |
| **Clinic coordinators and register staff** | Reconcile records, monitor follow-up completion, review scheduled versus delivered injections, maintain accurate patient histories |
| **Doctors and other treating clinicians** | Review an individual’s testing, treatment, ARF/RHD history, echoes, and referrals within an authorised clinical system |
| **Public-health teams and programme managers** | Examine aggregate trends, testing coverage, programme delivery, and changes around interventions |
| **Government health planners** | Use reviewed, aggregated reports to understand service needs and programme performance |
| **Aboriginal Community Controlled Health Organisations and community-appointed representatives** | Govern access and interpretation, assess locally relevant service delivery, and decide how findings are communicated |

**The person running the machine may be a nurse or trained health worker—not a separate “tester.”** The instrument itself supplies messages; staff connect those messages to the person and visit.

A plausible information flow is:

**Testing staff → clinic/research coordinator → researchers and programme teams → approved aggregate reporting to decision-makers.**

Doctors may use the individual clinical record, while government planners would generally need summaries rather than identifiable test-by-test records.

**For our hackathon product, I would choose a research/trial coordinator as the primary user**, with testing staff and clinic coordinators as supporting users. That person sits closest to the problem we can demonstrate: reconciling machine output, finding unresolved or inconsistent records, and producing trustworthy analysis.

If we instead choose programme evaluation as the main problem, the primary user becomes a **public-health programme manager**. Trying to serve both audiences equally from the first screen would make the product less focused.
