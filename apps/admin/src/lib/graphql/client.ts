export interface GraphqlError {
  extensions?: {
    code?: string;
  };
  message: string;
}

export interface GraphqlResponse<TData> {
  data?: TData;
  errors?: GraphqlError[];
}

export async function adminGraphqlRequest<
  TData,
  TVariables = Record<string, unknown>,
>(query: string, variables?: TVariables): Promise<GraphqlResponse<TData>> {
  const base = process.env.NEXT_PUBLIC_API_URL;

  if (!base) {
    throw new Error("NEXT_PUBLIC_API_URL is not configured.");
  }

  const response = await fetch(`${base}/graphql`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    credentials: "include",
    body: JSON.stringify({
      query,
      variables,
    }),
  });

  if (!response.ok) {
    throw new Error(`GraphQL request failed with status ${response.status}.`);
  }

  return (await response.json()) as GraphqlResponse<TData>;
}
