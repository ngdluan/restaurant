import { createFileRoute } from "@tanstack/react-router";
import { DishFormScreen } from "../components/dish-form-screen.tsx";

export const Route = createFileRoute("/_staff/m5_/$dishId")({ component: EditDish });

function EditDish() {
  const { dishId } = Route.useParams();
  return <DishFormScreen key={dishId} dishId={dishId} />;
}
