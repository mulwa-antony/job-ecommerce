import { useEffect, useRef, useState } from 'react';
import type { Category, Product, RealtimeMessage, StorefrontSettings } from '../shared/types.ts';

interface RealtimeHandlers {
  onCategoriesUpdated: (categories: Category[]) => void;
  onProductsUpdated: (products: Product[]) => void;
  onStorefrontUpdated: (storefront: StorefrontSettings) => void;
  onOrdersUpdated: () => void;
  onReconnect: () => void;
}

export function useRealtimeSync(handlers: RealtimeHandlers): { connected: boolean } {
  const [connected, setConnected] = useState(false);
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    let socket: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let disposed = false;
    let hasConnectedOnce = false;
    let attempt = 0;

    function connect(): void {
      if (disposed) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${protocol}//${window.location.host}/ws`;

      try {
        socket = new WebSocket(url);
      } catch {
        scheduleReconnect();
        return;
      }

      socket.onopen = () => {
        if (disposed) return;
        setConnected(true);
        attempt = 0;
        if (hasConnectedOnce) {
          handlersRef.current.onReconnect();
        }
        hasConnectedOnce = true;
      };

      socket.onmessage = (event) => {
        if (disposed) return;
        try {
          const message = JSON.parse(String(event.data)) as RealtimeMessage;
          if (message.type === 'categories:updated') {
            handlersRef.current.onCategoriesUpdated(message.categories);
          } else if (message.type === 'products:updated') {
            handlersRef.current.onProductsUpdated(message.products);
          } else if (message.type === 'storefront:updated') {
            handlersRef.current.onStorefrontUpdated(message.storefront);
          } else if (message.type === 'orders:updated') {
            handlersRef.current.onOrdersUpdated();
          }
        } catch {
          // Ignore malformed frames
        }
      };

      socket.onclose = () => {
        if (disposed) return;
        setConnected(false);
        scheduleReconnect();
      };

      socket.onerror = () => {
        if (socket && socket.readyState === WebSocket.OPEN) {
          socket.close();
        }
      };
    }

    function scheduleReconnect(): void {
      if (disposed || reconnectTimer !== null) return;
      const delay = Math.min(1000 * Math.pow(1.6, attempt), 10000);
      attempt += 1;
      reconnectTimer = window.setTimeout(() => {
        reconnectTimer = null;
        connect();
      }, delay);
    }

    connect();

    return () => {
      disposed = true;
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
      }
      if (socket) {
        socket.close();
      }
    };
  }, []);

  return { connected };
}
