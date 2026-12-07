from dataclasses import dataclass

ROLES = (
    "Software Engineer",
    "Backend Engineer",
    "AI/ML Engineer",
    "Data Analyst",
    "Product Manager",
    "AI Product Manager",
    "Full-Stack Engineer",
    "Custom Role",
)
CATEGORIES = (
    "Technical Knowledge",
    "Problem Solving",
    "Behavioral Questions",
    "System Design",
    "Product Thinking",
    "AI Fundamentals",
    "Data Interpretation",
    "Communication",
)
DIFFICULTIES = ("beginner", "intermediate", "advanced")


@dataclass(frozen=True)
class Question:
    key: str
    category: str
    skill: str
    question: str
    concepts: tuple[str, ...]
    reference: str
    mistakes: tuple[str, ...] = ()


BANK = (
    Question(
        "cache",
        CATEGORIES[0],
        "Caching",
        "How would you use a cache to speed up a read-heavy API?",
        ("expiration", "cache invalidation", "cache hit"),
        "Cache repeated reads at an appropriate layer. Measure cache hit rate, use expiration to bound "
        "staleness, and plan cache invalidation when records change.",
        ("cached data is always current",),
    ),
    Question(
        "index",
        CATEGORIES[0],
        "Database Design",
        "What does an index improve, and what does it cost?",
        ("faster reads", "slower writes", "storage"),
        "An index can allow faster reads by reducing scanning. It requires storage and can cause slower "
        "writes because the index must be maintained.",
    ),
    Question(
        "tests",
        CATEGORIES[0],
        "Testing",
        "What tests would you add before changing a payment form?",
        ("validation", "integration test", "failure case"),
        "Cover validation for rejected input, an integration test for the approved path, and a failure "
        "case such as a timeout that leaves the form safe to retry.",
    ),
    Question(
        "duplicates",
        CATEGORIES[1],
        "Problem Decomposition",
        "How would you find duplicates in a large file?",
        ("memory limit", "hash", "sort"),
        "Clarify the identity key and memory limit. Hash records into manageable partitions or sort the "
        "file externally and compare adjacent records.",
    ),
    Question(
        "rollback",
        CATEGORIES[1],
        "Debugging",
        "A new release triples page errors. How do you respond?",
        ("rollback", "logs", "reproduce"),
        "Check impact, rollback or disable the change, then use logs to reproduce the error, verify the "
        "fix and monitor the next rollout.",
    ),
    Question(
        "ambiguity",
        CATEGORIES[1],
        "Problem Decomposition",
        "What would you do with a vague request to improve performance?",
        ("baseline", "bottleneck", "success metric"),
        "Agree on a success metric and collect a baseline. Profile a representative workload, identify a "
        "bottleneck and measure the change against the baseline.",
    ),
    Question(
        "tradeoff",
        CATEGORIES[2],
        "Collaboration",
        "Describe a disagreement about a project trade-off. How did you resolve it?",
        ("trade-off", "decision", "outcome"),
        "Describe the disagreement and decision criteria, explain your trade-off and contribution, then "
        "give the observable outcome and what you would change.",
    ),
    Question(
        "mistake",
        CATEGORIES[2],
        "Reflection",
        "Describe a mistake you owned and how you reduced the chance it would recur.",
        ("responsibility", "impact", "prevention"),
        "Explain the context, take responsibility for your action, describe the impact, and provide a "
        "concrete prevention measure and follow-up.",
    ),
    Question(
        "priorities",
        CATEGORIES[2],
        "Prioritization",
        "Tell me how you handled two important deadlines with limited time.",
        ("prioritize", "constraints", "communicate"),
        "Name the constraints, explain how you prioritized trade-offs, communicate changes early, and "
        "give the measurable or observable outcome.",
    ),
    Question(
        "queue",
        CATEGORIES[3],
        "System Design",
        "Design notification delivery when some recipients are temporarily unavailable.",
        ("queue", "retry", "idempotency"),
        "Write a notification job to a durable queue, retry transient failures with backoff and use "
        "idempotency keys to prevent sending the same notification twice.",
    ),
    Question(
        "upload",
        CATEGORIES[3],
        "System Design",
        "Sketch a design for large file uploads over slow connections.",
        ("chunk", "resume", "integrity"),
        "Upload each chunk with a stable upload ID, resume unfinished chunks, and check integrity before "
        "making the completed object available.",
    ),
    Question(
        "permission",
        CATEGORIES[3],
        "Access Control",
        "How would you enforce access to team-owned project records?",
        ("authorization", "ownership", "audit"),
        "Require authorization on every operation, verify team membership and ownership on the server, "
        "and audit access decisions without logging record contents.",
    ),
    Question(
        "activation",
        CATEGORIES[4],
        "Product Metrics",
        "How would you define and measure activation for an interview practice tool?",
        ("first session", "cohort", "time window"),
        "Define activation as completing a first session within a clear time window, then measure the "
        "activated share of each eligible onboarding cohort.",
    ),
    Question(
        "feature",
        CATEGORIES[4],
        "Product Discovery",
        "How would you investigate requests for more detailed feedback?",
        ("interviews", "behavior", "prototype"),
        "Use consented interviews and observed behavior to learn when existing feedback falls short. "
        "Test a prototype and measure whether people act on the extra detail.",
    ),
    Question(
        "priority",
        CATEGORIES[4],
        "Prioritization",
        "How would you prioritize two competing feature proposals?",
        ("reach", "impact", "effort", "confidence"),
        "Compare reach, expected impact, evidence confidence and effort on an agreed scale, then record "
        "the reasoning and the assumptions that could change the ranking.",
    ),
    Question(
        "retrieval",
        CATEGORIES[5],
        "AI Fundamentals",
        "What does retrieval add to a language model application?",
        ("relevant documents", "grounding", "citations"),
        "Fetch relevant documents, use them as grounding for the answer, and verify that citations support "
        "the claims. Retrieval quality and document freshness still matter.",
        ("retrieval guarantees accuracy",),
    ),
    Question(
        "holdout",
        CATEGORIES[5],
        "AI Evaluation",
        "How would you test whether a new evaluator prompt generalizes?",
        ("held-out", "same inputs", "repeat"),
        "Choose and tune prompts on development data. Compare on the same held-out inputs with versioned "
        "configuration, repeat runs, and examine the conditions where quality changes.",
    ),
    Question(
        "calibration",
        CATEGORIES[5],
        "AI Evaluation",
        "What would you do if an AI feedback system sounds confident but makes mistakes?",
        ("reference labels", "uncertainty", "evidence"),
        "Compare with reviewed reference labels, test evidence grounding, and display uncertainty for cases "
        "where claims or the expected answer are ambiguous.",
    ),
    Question(
        "conversion",
        CATEGORIES[6],
        "Data Interpretation",
        "Sign-ups doubled but completions stayed flat. What do you check?",
        ("conversion rate", "segments", "instrumentation"),
        "Verify instrumentation, compute the stage conversion rate using comparable windows, and compare "
        "segments such as source, client and onboarding cohort.",
    ),
    Question(
        "average",
        CATEGORIES[6],
        "Statistics",
        "When can a higher average hide a decline in some groups?",
        ("group mix", "segment", "denominator"),
        "A change in group mix can raise the overall average while constituent segment metrics fall. "
        "Compare each segment with its denominator and use consistent weighting.",
    ),
    Question(
        "missing",
        CATEGORIES[6],
        "Data Quality",
        "How would you assess a dashboard that suddenly has fewer logged events?",
        ("tracking", "missing data", "independent source"),
        "Compare with an independent source, check recent tracking changes and whether missing data clusters "
        "by client or event, then qualify the metric until coverage is restored.",
    ),
    Question(
        "audience",
        CATEGORIES[7],
        "Communication",
        "Explain a technical delay to a teammate who is planning a release.",
        ("impact", "options", "next update"),
        "Start with the release impact, explain the constraint in familiar terms, give options and a "
        "recommendation, and commit to the time of the next update.",
    ),
    Question(
        "unknown",
        CATEGORIES[7],
        "Communication",
        "How would you answer an interview question when you do not know the result?",
        ("assumptions", "uncertainty", "verify"),
        "State the uncertainty, describe assumptions, work through what you can derive, and explain how "
        "you would verify the uncertain part.",
    ),
    Question(
        "decision",
        CATEGORIES[7],
        "Communication",
        "How would you present an experiment with a small and inconclusive sample?",
        ("sample size", "limitations", "next step"),
        "Give the sample size, observed result and limitations. State what decisions the evidence supports "
        "and propose a follow-up next step.",
    ),
)

ROLE_CATEGORIES = {
    "Software Engineer": (0, 1, 3, 7),
    "Backend Engineer": (0, 3, 1, 6),
    "AI/ML Engineer": (5, 6, 0, 3),
    "Data Analyst": (6, 5, 7, 1),
    "Product Manager": (4, 6, 2, 7),
    "AI Product Manager": (5, 4, 6, 7),
    "Full-Stack Engineer": (0, 3, 7, 1),
}


def choose_questions(role: str, category: str, difficulty: str, count: int, seen: set[str]) -> list[Question]:
    focus = ROLE_CATEGORIES.get(role, (1, 7, 2, 4))
    levels = DIFFICULTIES.index(difficulty)
    ordered = sorted(
        enumerate(BANK),
        key=lambda pair: (
            pair[1].key in seen,
            pair[1].category != category,
            min(
                (index for index, value in enumerate(focus) if CATEGORIES[value] == pair[1].category),
                default=8,
            ),
            abs(pair[0] % 3 - levels),
        ),
    )
    return [question for _, question in ordered[:count]]


def diversify(question: Question, role: str, difficulty: str) -> str:
    framing = {
        "beginner": "Walk through the main idea and give a concrete example.",
        "intermediate": "Explain your reasoning and how you would check that your approach works.",
        "advanced": "Address one trade-off or failure mode and explain how you would verify your decision.",
    }
    return f"{question.question} In the context of a {role} interview, {framing[difficulty][0].lower()}{framing[difficulty][1:]}"


def skill_taxonomy(role: str) -> list[str]:
    category_set = {CATEGORIES[index] for index in ROLE_CATEGORIES.get(role, (1, 7, 2, 4))}
    return list(dict.fromkeys(question.skill for question in BANK if question.category in category_set))
