import AuthPanel from "./AuthPanel";

function Register({ onSuccess, onSwitch }) {
  return <AuthPanel mode="signup" onSuccess={onSuccess} onSwitch={onSwitch} />;
}

export default Register;
