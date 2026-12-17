# Example audit · The Last Platform

This is a fictional example of a [GameDev Craft audit](../skills/gamedev-craft-audit/SKILL.md). The observations, timings and test results below illustrate what a report can look like when a reviewer has a playable build.

## Verdict

**Hold the demo until the restart bug is resolved.** The player can learn the ferry jump in one attempt, but retrying during the arrival sequence can leave the player unable to move. Protect the fast retry and the clear landing cues. Spend the next session reproducing that lock before adding effects.

**Scope.** Five-minute festival demo of a 2D platformer. Local development build 0.4.2, desktop, keyboard, disposable save. The target is an unattended kiosk where a visitor can learn, fail, recover and leave the next person a clean start. No packaged build or controller was available.

## Coverage

| Area | Result in this sample |
| --- | --- |
| First decision and learning | Working. The first short crossing rehearses the long jump without a hazard. |
| Movement and camera | Needs work. The rider shakes when the ferry reverses. |
| Retry and persistence | Blocked. Restart sometimes loses input. Checks used a fresh profile only. |
| Challenge and progression | Working in the first two rooms. The finale is untested. |
| Art, sound and feedback | A bright edge and a short chime identify a landing. The last platform blends into the fog with sound muted. |
| UI and access | Missing a required kiosk reset. Neither the pause menu nor the documented operator controls offer it. Controller navigation is untested. |
| Loading and performance | Untested on kiosk hardware. The capture alone cannot establish frame pacing. |
| Multiplayer | Inapplicable to this solo demo. |

## Ranked findings

### 1. Blocker · Restart can leave input disabled

**Observed.** In two of five attempts, pressing Restart after the ferry arrives but before the gate opens left the new character idle. The simulation continued. Restart after the gate opened worked five times. The trace showed two movement locks acquired and one released in the failed path.

**Inferred cause, medium confidence.** Arrival and restart may both hold the input lock. Inspect which transition owns each lock before changing the controller.

**Next move, likely small if the issue is local.** Use a single completion path for interrupted arrival. Cancel obsolete callbacks and release only the lock owned by the cancelled sequence.

**Pass condition.** Restart before arrival, during arrival and after the gate opens. Repeat each case ten times. Every restart returns control, the gate matches saved progress and no obsolete scene callback changes the new run.

### 2. High · The next visitor inherits the previous run

**Observed.** After a manual exit from room two, Continue returns to room two. The kiosk brief requires a fresh start for each visitor.

**Next move, medium effort.** Give the operator a reset for the temporary kiosk session. Preserve persistent accessibility preferences and keep ordinary player saves outside the reset.

**Pass condition.** Reset from play, pause and the end screen. A new visitor starts in room one each time. The operator’s text size and the separate test save survive.

### 3. Medium · The passenger shakes at reversals

**Observed.** A frame-by-frame capture shows alternating gaps between the rider and the deck at direction changes. The deck itself moves smoothly.

**Inferred cause, low confidence.** The rider, platform and camera may sample different transforms. Capture both simulation ticks and displayed positions before changing interpolation.

**Pass condition.** A stationary passenger maintains contact at both target refresh rates. Recorded simulation inputs still produce the same tick states.

### 4. Medium · The last landing is hard to locate when muted

**Observed.** In the second room, the fog and the far platform have nearly identical brightness. Only the landing chime clearly distinguishes the end of the crossing in the recording. No player recognition test has run.

**Next move, small art comparison.** Compare a narrow rim against a local reduction in fog at the actual kiosk resolution. Keep the sky and foreground unchanged.

**Pass condition.** A fresh tester can point to the landing area before jumping with sound off. Check again with the brightest background in the loop.

## Roadmap

| When | Action | Evidence to bring back |
| --- | --- | --- |
| Next session | Reproduce and repair restart ownership. | Transition trace and before/during/after test results. |
| Before the kiosk build | Add session reset and verify controller-only completion, restart and exit on the target machine. | Packaged build ID, full-route recording and reset checks. |
| After the blockers | Recheck passenger motion and compare landing treatments. Defer extra particles. | Matched captures and a first-time muted playtest. |

**First follow-up task**

```text
Reproduce the ferry restart lock using a disposable profile. Trace each
movement lock from acquisition to release. Fix only the interrupted
arrival path. Keep checkpoint behavior and normal pause intact. Test
restart before, during and after arrival and report any untested case.
```
