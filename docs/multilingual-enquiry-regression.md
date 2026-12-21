# Multilingual enquiry completion

Reviewed three recent browser conversations. The Bengali switch succeeded, but two enquiries invoked `end_call` with selected requirements still unanswered. The English enquiry also omitted specialist and cashless checks. Case inputs were present and sessions ended by tool, not the duration limit.

The agent now has an explicit ordered completion gate across languages. Each applicable bed, specialist, support, insurance, cashless, approval and financial check remains pending until answered or explicitly unknown after one clarification. Language changes and patient name/age questions must resume the first pending check. A vague answer prompts one naturally rephrased follow-up; unresolved replies stay unknown. Stops, wrong branches and inability to provide emergency assessment still permit early closure.

Live version: `agtvrsn_2401madcxj8eeb2v557taw2wdw9x`.

Provider regression: `test_2801madcme6he9r90bcjnxene5t5` (fictional hospital/case, no real transcript copied). Baseline suite `suite_5201madcn81eev5vdjcdnnk8h629` reproduced missing trauma specialist, cashless, approval and ICU daily rate. The corrected run was rejected with `quota_exceeded`: workspace credits insufficient. The correction is published and configuration readback matches; corrected provider behavior is **not yet validated**. Run this attached test after replenishing ElevenLabs credits, then test voice switches in Bengali, Hindi, Kannada and Tamil with the microphone.

Comparison match counts use requested positive availability/coverage answers and whether an explicitly quoted deposit fits the selected budget. Unknowns do not count; approval being required and a treatment cost quote are not benefits by themselves. A range crossing the budget stays unknown. A tie, unfinished session or a leading case with a required care item unavailable does not get a preference badge. This is a roleplay comparison, not clinical approval. Phone and map actions use the authenticated place lookup's actual contact details, not the configured demo destination.
