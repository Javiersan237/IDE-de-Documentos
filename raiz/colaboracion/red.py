"""Transporte en vivo entre ventanas de Raíz en la MISMA computadora, con sockets de Python (sin librerías).

La primera ventana que abre se vuelve el «centro» (escucha en 127.0.0.1, nunca en la red); las demás se conectan a
ella. Al conectarse, una ventana nueva recibe el documento completo; luego cada cambio viaja a todas. Si el centro
se cierra, otra ventana toma su lugar sola.

Mensajes: 1 byte de tipo + 4 bytes de largo + datos.  H hola · E estado completo · U actualización · P número de ventanas
"""
import asyncio
import random
import struct

PUERTO = 5182


async def _leer(r):
    cab = await r.readexactly(5)
    tipo, largo = cab[:1], struct.unpack(">I", cab[1:])[0]
    return tipo, await r.readexactly(largo)


def _marco(tipo, datos=b""):
    return tipo + struct.pack(">I", len(datos)) + datos


class Red:
    def __init__(self, puente, listo=lambda recibido: None, pares=lambda n: None, puerto=PUERTO):
        self.puente, self.al_listo, self.al_pares, self.puerto = puente, listo, pares, puerto
        self.clientes = set()          # si somos el centro: las ventanas conectadas
        self.centro = None             # si somos cliente: el escritor hacia el centro
        self.servidor = None
        self.cerrado = False
        puente.enviar = self._enviar_local

    # ------------------------------------------------------------------ arranque
    async def iniciar(self, primera_vez=True):
        while not self.cerrado:
            try:
                r, w = await asyncio.open_connection("127.0.0.1", self.puerto)
            except OSError:
                try:
                    self.servidor = await asyncio.start_server(self._atender, "127.0.0.1", self.puerto)
                except OSError:
                    await asyncio.sleep(random.uniform(0.1, 0.5))   # otra ventana ganó el puerto al mismo tiempo: conectarse a ella
                    continue
                if self.puente.vacio():
                    self.al_listo(False)        # somos la primera: nuestro documento es el de todos
                self.al_pares(0)
                return
            self.centro = w
            w.write(_marco(b"H"))
            await w.drain()
            asyncio.get_running_loop().create_task(self._escuchar_centro(r, primera_vez))
            return

    def cerrar(self):
        self.cerrado = True
        for w in list(self.clientes) + ([self.centro] if self.centro else []):
            w.close()
        if self.servidor:
            self.servidor.close()

    # ------------------------------------------------------------------ como centro
    async def _atender(self, r, w):
        self.clientes.add(w)
        self._avisar_pares()
        try:
            while True:
                tipo, datos = await _leer(r)
                if tipo == b"H":
                    w.write(_marco(b"E", self.puente.estado()))
                elif tipo == b"U":
                    self.puente.recibir(datos)
                    self._a_todos(_marco(b"U", datos), excepto=w)
        except (asyncio.IncompleteReadError, ConnectionError, OSError):
            pass
        finally:
            self.clientes.discard(w)
            w.close()
            self._avisar_pares()

    def _a_todos(self, marco, excepto=None):
        for c in list(self.clientes):
            if c is not excepto:
                try:
                    c.write(marco)
                except (ConnectionError, OSError):
                    self.clientes.discard(c)

    def _avisar_pares(self):
        n = len(self.clientes)
        self.al_pares(n)
        self._a_todos(_marco(b"P", struct.pack(">I", n)))

    # ------------------------------------------------------------------ como cliente
    async def _escuchar_centro(self, r, primera_vez):
        try:
            while True:
                tipo, datos = await _leer(r)
                if tipo == b"E":
                    self.puente.recibir(datos)
                    # Y le mandamos lo nuestro: lo que se editó mientras estábamos desconectados no se pierde
                    # (pycrdt junta las dos copias sin duplicar).
                    self.centro.write(_marco(b"U", self.puente.estado()))
                    if primera_vez:
                        self.al_listo(True)
                        primera_vez = False
                elif tipo == b"U":
                    self.puente.recibir(datos)
                elif tipo == b"P":
                    self.al_pares(struct.unpack(">I", datos)[0])
        except (asyncio.IncompleteReadError, ConnectionError, OSError):
            pass
        self.centro = None
        if not self.cerrado:   # el centro se cerró: alguien toma su lugar (con una pausa al azar para no chocar)
            await asyncio.sleep(random.uniform(0.1, 0.6))
            await self.iniciar(primera_vez=False)

    # ------------------------------------------------------------------ cambios locales
    def _enviar_local(self, actualizacion):
        marco = _marco(b"U", actualizacion)
        if self.centro is not None:
            try:
                self.centro.write(marco)
            except (ConnectionError, OSError):
                pass
        else:
            self._a_todos(marco)
