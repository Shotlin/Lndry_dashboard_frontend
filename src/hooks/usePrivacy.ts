"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import {
  createDataBreach,
  getDataBreaches,
  getPrivacyRequests,
  notifyBreachUsers,
  respondToPrivacyRequest,
  updateDataBreach,
  type BreachAudience,
  type PrivacyRequestParams,
} from "@/services/privacy.service"
import type { DataBreachUpdate, NewDataBreach } from "@/types/privacy.types"
import { getErrorMessage } from "@/lib/error-message"

const REQUESTS = ["privacy-requests"]
const BREACHES = ["data-breaches"]

function useSaving<V>(key: string[], fn: (vars: V) => Promise<unknown>, done: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      toast.success(done)
      qc.invalidateQueries({ queryKey: key })
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })
}

export const usePrivacyRequests = (params: PrivacyRequestParams) =>
  useQuery({ queryKey: [...REQUESTS, params], queryFn: () => getPrivacyRequests(params) })

export const useRespondToPrivacyRequest = () =>
  useSaving(
    REQUESTS,
    ({ id, ...body }: { id: string; response: string; status: "RESOLVED" | "REJECTED" }) =>
      respondToPrivacyRequest(id, body),
    "Reply saved",
  )

export const useDataBreaches = () => useQuery({ queryKey: BREACHES, queryFn: getDataBreaches })

export const useCreateDataBreach = () =>
  useSaving(BREACHES, (body: NewDataBreach) => createDataBreach(body), "Breach recorded")

export const useUpdateDataBreach = () =>
  useSaving(BREACHES, ({ id, body }: { id: string; body: DataBreachUpdate }) => updateDataBreach(id, body), "Saved")

export const useNotifyBreachUsers = () =>
  useSaving(
    BREACHES,
    ({ id, ...body }: { id: string; message: string; audience: BreachAudience }) => notifyBreachUsers(id, body),
    "Message sent to users",
  )
