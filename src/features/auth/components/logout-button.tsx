import { logout } from "@/features/auth/actions";

type LogoutButtonProps = {
  className?: string;
};

export function LogoutButton({ className }: LogoutButtonProps) {
  return (
    <form action={logout}>
      <button className={className} type="submit">
        退出登录
      </button>
    </form>
  );
}
