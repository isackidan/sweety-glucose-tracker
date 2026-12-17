import React from "react";
import AuthForm from "./AuthForm.jsx";
export default function SignupPage(props) {
  return (
    <AuthForm
      {...props}
      signup
      endpoint="register"
      title="Start your journal"
      description="Create an account to keep your readings together."
      submitLabel="Create account"
      switchLabel="Log in"
    />
  );
}
