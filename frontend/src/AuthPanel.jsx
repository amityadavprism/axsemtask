import { useState } from "react";

const API = import.meta.env.VITE_API_URL || "/api";

function AuthPanel({ mode, onSuccess, onSwitch }) {
  const [step, setStep] = useState("form");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [unverified, setUnverified] = useState(false);
  const [busy, setBusy] = useState(false);
  const registering = mode === "signup";

  async function post(path, body) {
    const response = await fetch(`${API}/auth/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await response.json();
    if (!response.ok) {
      const requestError = new Error(data.message || "Request failed.");
      requestError.code = data.code;
      throw requestError;
    }
    return data;
  }

  async function submitCredentials(event) {
    event.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    try {
      if (registering) {
        const data = await post("signup", { name, email, password });
        setCode("");
        setStep("verify");
        setNotice(data.message);
      } else {
        const data = await post("login", { email, password });
        onSuccess(data.user, data.token);
      }
    } catch (requestError) {
      setUnverified(requestError.code === "EMAIL_NOT_VERIFIED");
      setError(requestError.message || "Unable to reach the server. Is the backend running?");
    } finally {
      setBusy(false);
    }
  }

  async function verifyEmail(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const data = await post("verify-email", { email, code });
      onSuccess(data.user, data.token);
    } catch (requestError) {
      setError(requestError.message || "Could not verify your email.");
    } finally {
      setBusy(false);
    }
  }

  async function resendVerification() {
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const data = await post("resend-verification", { email });
      setStep("verify");
      setCode("");
      setNotice(data.message);
    } catch (requestError) {
      setError(requestError.message || "Could not send a verification code.");
    } finally {
      setBusy(false);
    }
  }

  async function requestReset(event) {
    event.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const data = await post("forgot-password", { email });
      setCode("");
      setStep("reset");
      setNotice(data.message);
    } catch (requestError) {
      setError(requestError.message || "Could not request a reset code.");
    } finally {
      setBusy(false);
    }
  }

  async function resetPassword(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const data = await post("reset-password", { email, code, password });
      setPassword("");
      setCode("");
      setStep("form");
      setNotice(data.message);
      setUnverified(false);
    } catch (requestError) {
      setError(requestError.message || "Could not reset your password.");
    } finally {
      setBusy(false);
    }
  }

  function goBack() {
    setStep("form");
    setCode("");
    setError("");
    setNotice("");
  }

  return (
    <section>
      <h2>
        {step === "verify" ? "Verify your email" :
          step === "forgot" ? "Reset your password" :
            step === "reset" ? "Choose a new password" :
              registering ? "Create an account" : "Sign in"}
      </h2>
      {step === "form" && notice && <p role="status">{notice}</p>}

      {step === "form" && (
        <form onSubmit={submitCredentials}>
          {registering && (
            <p>
              <label>
                Name
                <input
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  minLength={2}
                  maxLength={80}
                  required
                />
              </label>
            </p>
          )}
          <p>
            <label>
              Email address
              <input
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </label>
          </p>
          <p>
            <label>
              Password
              <input
                type="password"
                autoComplete={registering ? "new-password" : "current-password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                minLength={registering ? 8 : undefined}
                maxLength={128}
                required
              />
            </label>
          </p>
          {error && <p role="alert">{error}</p>}
          <button disabled={busy}>
            {busy ? "Please wait..." : registering ? "Create account" : "Sign in"}
          </button>
        </form>
      )}

      {step === "verify" && (
        <>
          <p>Enter the 4-digit code sent to {email}.</p>
          <form onSubmit={verifyEmail}>
            <label>
              Verification code
              <input
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{4}"
                maxLength={4}
                value={code}
                onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 4))}
                required
              />
            </label>
            {notice && <p role="status">{notice}</p>}
            {error && <p role="alert">{error}</p>}
            <button disabled={busy || code.length !== 4}>{busy ? "Verifying..." : "Verify email"}</button>
            <button type="button" onClick={resendVerification} disabled={busy}>Resend code</button>
          </form>
        </>
      )}

      {step === "forgot" && (
        <form onSubmit={requestReset}>
          <p>Enter your registered email address. If it has an account, we will send a reset code.</p>
          <label>
            Email address
            <input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
          </label>
          {error && <p role="alert">{error}</p>}
          <button disabled={busy}>{busy ? "Sending..." : "Send reset code"}</button>
          <button type="button" onClick={goBack}>Back to sign in</button>
        </form>
      )}

      {step === "reset" && (
        <>
          <p>Enter the 4-digit code sent to {email}, then choose a new password.</p>
          {notice && <p role="status">{notice}</p>}
          <form onSubmit={resetPassword}>
            <label>
              Reset code
              <input
                inputMode="numeric"
                pattern="[0-9]{4}"
                maxLength={4}
                value={code}
                onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 4))}
                required
              />
            </label>
            <label>
              New password
              <input
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                minLength={8}
                maxLength={128}
                required
              />
            </label>
            {error && <p role="alert">{error}</p>}
            <button disabled={busy || code.length !== 4}>{busy ? "Updating..." : "Reset password"}</button>
          </form>
        </>
      )}

      {step === "form" && !registering && (
        <p>
          <button type="button" onClick={() => { setError(""); setNotice(""); setStep("forgot"); }}>
            Forgot password?
          </button>
          {unverified && (
            <button type="button" onClick={resendVerification} disabled={busy}>
              Resend verification code
            </button>
          )}
        </p>
      )}
      {step === "form" && (
        <p>
          {registering ? "Already have an account? " : "New here? "}
          <button type="button" onClick={onSwitch}>
            {registering ? "Sign in" : "Create an account"}
          </button>
        </p>
      )}
      {(step === "verify" || step === "reset") && (
        <p><button type="button" onClick={goBack}>Back</button></p>
      )}
    </section>
  );
}

export default AuthPanel;
