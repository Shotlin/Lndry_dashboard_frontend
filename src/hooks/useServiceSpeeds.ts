"use client"

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { getServiceSpeeds, createServiceSpeed, updateServiceSpeed } from "@/services/service-speeds.service"
import type { ServiceSpeedPayload } from "@/types/service-speed.types"

function getErrorMessage(error: unknown): string {
  const resp = (error as { response?: { data?: { message?: string } } })?.response
  if (resp?.data?.message) return resp.data.message
  if (error instanceof Error) return error.message
  return "Something went wrong"
}

const KEY = ["service-speeds"]

export function useServiceSpeeds() {
  return useQuery({ queryKey: KEY, queryFn: getServiceSpeeds, staleTime: 30_000 })
}

export function useCreateServiceSpeed() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: ServiceSpeedPayload) => createServiceSpeed(payload),
    onSuccess: () => {
      toast.success("Service created. Vendors and customers will see it now.")
      qc.invalidateQueries({ queryKey: KEY })
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })
}

export function useUpdateServiceSpeed() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: ServiceSpeedPayload }) => updateServiceSpeed(id, payload),
    onSuccess: () => {
      toast.success("Service saved")
      qc.invalidateQueries({ queryKey: KEY })
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })
}
