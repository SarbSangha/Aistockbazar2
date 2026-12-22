import { memo } from 'react';

/** The flying robot and its "Ask ARC-1" launcher. The engine owns this DOM: never re-render it. */
export default memo(function Companion() {
  return (
    <>
      <div id="air" aria-hidden="true" hidden><canvas width="308" height="132" id="engine" /><div id="jet" /></div>
      <button type="button" id="ask" aria-label="Ask ARC-1" aria-haspopup="dialog" inert><span id="cue">Ask ARC-1</span></button>
    </>
  );
});
