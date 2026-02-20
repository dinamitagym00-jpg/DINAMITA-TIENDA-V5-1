DINAMITA TPV TIENDA AZUL v5 (Web + Admin Firebase)

1) Configura Firebase:
- Crea un proyecto Firebase
- Activa Firestore Database (modo producción o prueba)
- En Hosting NO es necesario si usas Vercel

2) Pega tu configuración:
Edita: assets/firebase-config.json
Reemplaza los valores REPLACE_ME por tu firebaseConfig real.
WhatsApp de pruebas: 5581674592 (puedes cambiarlo ahí).

3) Reglas Firestore (recomendado para pruebas rápidas):
En producción, crea reglas con Auth.
Para pruebas (NO recomendado para público), puedes permitir lectura pública y escritura solo desde admin.

4) Tienda pública:
Abre /tienda/index.html
Carrito envía pedido a WhatsApp y guarda el pedido en colección "orders".

5) Panel admin:
Dentro de la TPV, módulo "Página" administra:
- categorías
- productos + variantes
- banners
- zonas y transportadoras
- pedidos

Colecciones:
categories, products, banners, shippingZones, carriers, orders, storeSettings(main)
