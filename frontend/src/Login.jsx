import AuthPanel from "./AuthPanel";

function Login({ onSuccess, onSwitch }) {
  return <AuthPanel mode="login" onSuccess={onSuccess} onSwitch={onSwitch} />;
}

export default Login;
