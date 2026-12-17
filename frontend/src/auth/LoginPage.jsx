import React from "react";
import AuthForm from "./AuthForm.jsx";
export default function LoginPage(props) {
  return (
    <AuthForm
      {...props}
      endpoint="login"
      title="Welcome back"
      description="Log in to access your glucose journal."
      submitLabel="Log in"
      switchLabel="Create an account"
    />
  );
}
