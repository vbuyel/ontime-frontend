import type { QueryClient } from '@tanstack/react-query'

/** A service changed: every list, the masters (their service ids) and the service itself reload. */
export function publishCatalog(queryClient: QueryClient, serviceId: string) {
  void queryClient.invalidateQueries({ queryKey: ['services'] })
  void queryClient.invalidateQueries({ queryKey: ['personnel'] })
  void queryClient.invalidateQueries({ queryKey: ['storefront', 'services'] })
  void queryClient.invalidateQueries({ queryKey: ['booking', 'services'] })
  void queryClient.invalidateQueries({ queryKey: ['service', serviceId] })
}
