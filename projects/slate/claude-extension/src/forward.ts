import { StreamableHTTPError } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { type Transport } from "@modelcontextprotocol/sdk/shared/transport.js";
import {
  ErrorCode,
  InitializeResultSchema,
  isInitializeRequest,
  isJSONRPCRequest,
  isJSONRPCResultResponse,
  type JSONRPCMessage,
  type RequestId,
} from "@modelcontextprotocol/sdk/types.js";

export async function forward(
  client: Transport,
  slate: Transport,
  slateUrl: string,
): Promise<void> {
  const initializeIds = new Set<RequestId>();

  client.onmessage = (message) => {
    if (isJSONRPCRequest(message) && isInitializeRequest(message)) {
      initializeIds.add(message.id);
    }
    slate.send(message).catch((error: unknown) => {
      if (isJSONRPCRequest(message)) {
        void client.send(failed(message.id, slateUrl, error));
      }
    });
  };
  slate.onmessage = (message) => {
    if (isJSONRPCResultResponse(message) && initializeIds.delete(message.id)) {
      const result = InitializeResultSchema.safeParse(message.result);
      if (result.success) {
        slate.setProtocolVersion?.(result.data.protocolVersion);
      }
    }
    void client.send(message);
  };
  client.onclose = () => void slate.close();
  slate.onerror = (error) => console.error(error);

  await slate.start();
  await client.start();
}

function failed(
  id: RequestId,
  slateUrl: string,
  error: unknown,
): JSONRPCMessage {
  // fetch rejects with a TypeError only when no response arrived.
  const message =
    error instanceof TypeError
      ? `Slate did not answer at ${slateUrl}. Check that Slate is running.`
      : `Slate at ${slateUrl} could not handle the request: ${describe(error)}`;
  return {
    jsonrpc: "2.0",
    id,
    error: { code: ErrorCode.InternalError, message },
  };
}

function describe(error: unknown): string {
  if (error instanceof StreamableHTTPError && (error.code ?? 0) > 0) {
    return `HTTP ${error.code}. ${error.message}`;
  }
  return error instanceof Error ? error.message : String(error);
}
