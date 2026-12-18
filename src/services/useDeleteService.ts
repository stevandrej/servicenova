import { useMutation, useQueryClient } from "@tanstack/react-query";
import { doc, deleteDoc, updateDoc } from "firebase/firestore";
import { db } from "../config/firebase";
import { TVehicleWithServices } from "../types/vehicle.type";
import { dateToFirebaseTimestamp } from "../utils/formatDate";
import { savedToast, settleLocally } from "./settleLocally";
import { toast } from "react-toastify";

export function useDeleteService() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      vehicleId,
      serviceId,
    }: {
      vehicleId: string;
      serviceId: string;
    }) => {
      const vehicle = queryClient
        .getQueryData<TVehicleWithServices[]>(["vehicles"])
        ?.find((v) => v.id === vehicleId);

      // services are newest-first, so only removing services[0] can change
      // which record the vehicle's reminder follows.
      const wasNewest = vehicle?.services[0]?.id === serviceId;
      const nextServiceDate = wasNewest
        ? vehicle.services[1]?.nextServiceDate ?? null
        : vehicle?.nextServiceDate ?? null;

      const writes: Promise<unknown>[] = [
        deleteDoc(doc(db, `vehicles/${vehicleId}/services/${serviceId}`)),
      ];

      // The vehicle doc's stored date is what fetchVehicles falls back to when
      // the newest remaining record has none. Leaving it alone meant the
      // deleted record's reminder came back on the next reload.
      if (wasNewest) {
        writes.push(
          updateDoc(doc(db, `vehicles/${vehicleId}`), {
            nextServiceDate: nextServiceDate
              ? dateToFirebaseTimestamp(nextServiceDate)
              : null,
          })
        );
      }

      return settleLocally({ nextServiceDate }, Promise.all(writes));
    },
    onSuccess: ({ nextServiceDate }, { vehicleId, serviceId }) => {
      savedToast("Service record deleted successfully");
      queryClient.setQueryData<TVehicleWithServices[]>(
        ["vehicles"],
        (oldData) => {
          if (!oldData) return oldData;
          return oldData.map((vehicle) => {
            if (vehicle.id === vehicleId) {
              return {
                ...vehicle,
                nextServiceDate,
                services: vehicle.services.filter(
                  (service) => service.id !== serviceId
                ),
              };
            }
            return vehicle;
          });
        }
      );
    },
    onError: () => {
      toast.error("Failed to delete service record. Please try again.");
    },
  });
}
