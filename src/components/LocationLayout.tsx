import { Outlet } from "react-router";
import { LocationSubnav } from "@/components/LocationSubnav";

export function LocationLayout() {
  return (
    <div>
      <LocationSubnav />
      <Outlet />
    </div>
  );
}
