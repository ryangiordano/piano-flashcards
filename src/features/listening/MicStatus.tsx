import { describeMicError } from "./errors";
import "./mic-status.css";

export function MicStatus({ error, debug }: { error: string | null; debug: string }) {
  return (
    <>
      {debug && <p className="dbg">{debug}</p>}
      {error && <p className="err">{describeMicError(error)}</p>}
    </>
  );
}
