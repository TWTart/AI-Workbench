export type LoginActionState = {
  status: "idle" | "error";
  message: string;
};

export type PasswordActionState = {
  status: "idle" | "error";
  message: string;
};
