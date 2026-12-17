import { useEffect, useState } from "react";
import "./App.css";

const PINES_LED = [5, 6, 7, 8];
const habitaciones = [
  { nombre: "Sala con comedor", clase: "sala", etiqueta: "Sala con comedor", id: 0 },
  { nombre: "Habitación grande", clase: "habitacion-grande", etiqueta: "Habitación grande", id: 1 },
  { nombre: "Habitación pequeña", clase: "habitacion-pequena", etiqueta: "Habitación pequeña", id: 2 },
  { nombre: "Baño", clase: "bano", etiqueta: "Baño", id: 3 },
];

async function consultarLeds(base, ruta) {
  if (!base) {
    throw new Error("Escribe la dirección del controlador que aparece en el monitor serie.");
  }

  const respuesta = await fetch(`${base}${ruta}`);
  if (!respuesta.ok) {
    throw new Error(`El controlador respondió con el código ${respuesta.status}.`);
  }

  const datos = await respuesta.json();
  if (!Array.isArray(datos.leds) || datos.leds.length !== PINES_LED.length ||
      !datos.leds.every(estado => typeof estado === "boolean")) {
    throw new Error("El controlador devolvió un estado de luces no válido.");
  }
  return datos.leds;
}

function mensajeError(error) {
  return error instanceof Error ? error.message : "No se pudo comunicar con el controlador.";
}

export default function App() {
  const [direccion, setDireccion] = useState(
    () => localStorage.getItem("esp-url") || "",
  );
  const [controladorUrl, setControladorUrl] = useState(
    () => localStorage.getItem("esp-url") || "",
  );
  const [leds, setLeds] = useState(Array(PINES_LED.length).fill(false));
  const [segundos, setSegundos] = useState(5);
  const [accionGeneral, setAccionGeneral] = useState("");
  const [errorControl, setErrorControl] = useState("");
  const todasEncendidas = leds.every(Boolean);
  const base = controladorUrl.trim().replace(/\/+$/, "");

  useEffect(() => {
    const cargar = async () => {
      try {
        setLeds(await consultarLeds(base, "/status"));
        setErrorControl("");
      } catch (error) {
        setErrorControl(mensajeError(error));
      }
    };

    cargar();
    const intervalo = setInterval(cargar, 3000);
    return () => clearInterval(intervalo);
  }, [base]);

  const toggle = async (id) => {
    try {
      const estadoNuevo = leds[id] ? 0 : 1;
      setLeds(await consultarLeds(base, `/led?id=${id}&state=${estadoNuevo}`));
      setErrorControl("");
    } catch (error) {
      setErrorControl(mensajeError(error));
    }
  };

  const programar = async () => {
    const duracion = Number(segundos);
    if (!Number.isInteger(duracion) || duracion < 5 || duracion > 120) {
      setErrorControl("El temporizador debe estar entre 5 y 120 segundos.");
      return;
    }

    try {
      setLeds(await consultarLeds(base, `/timer?Secs=${duracion}`));
      setErrorControl("");
    } catch (error) {
      setErrorControl(mensajeError(error));
    }
  };

  const cambiarTodas = async (encender) => {
    setAccionGeneral(encender ? "encender" : "apagar");
    setErrorControl("");
    try {
      setLeds(await consultarLeds(base, `/all?state=${encender ? 1 : 0}`));
    } catch (error) {
      setErrorControl(mensajeError(error));
    } finally {
      setAccionGeneral("");
    }
  };

  return (
    <div className="casa">
      <header className="encabezado">
        <p className="sobre-titulo">Plano interactivo</p>
        <h1>Mi casa inteligente</h1>
        <p className="subtitulo">Controla la iluminación de cada espacio de tu hogar.</p>
      </header>

      <form
        className="conexion"
        aria-label="Conexión con el controlador"
        onSubmit={evento => {
          evento.preventDefault();
          const entrada = direccion.trim();
          const conProtocolo = entrada && !/^https?:\/\//i.test(entrada)
            ? `http://${entrada}`
            : entrada;
          const url = conProtocolo.replace(/\/+$/, "");
          setDireccion(url);
          setControladorUrl(url);
          localStorage.setItem("esp-url", url);
        }}
      >
        <label htmlFor="direccion-controlador">Dirección del controlador Arduino</label>
        <div className="entrada-controlador">
          <input
            id="direccion-controlador"
            type="text"
            inputMode="url"
            value={direccion}
            placeholder="192.168.1.50"
            onChange={evento => setDireccion(evento.target.value)}
          />
          <button type="submit" className="boton-conectar">Conectar</button>
        </div>
        <span>Usa la dirección IP que aparece en el monitor serie del Arduino.</span>
      </form>

      <section className="control-general" aria-label="Control general de luces">
        <div className="control-general-info">
          <span className="icono-general" aria-hidden="true">✦</span>
          <div>
            <p className="control-general-etiqueta">Acceso rápido</p>
            <h2>Iluminación general</h2>
            <p>{leds.filter(Boolean).length} de {PINES_LED.length} luces encendidas</p>
          </div>
        </div>
        <div className="acciones-generales">
          <button
            type="button"
            className="boton-todas boton-encender"
            onClick={() => cambiarTodas(true)}
            disabled={Boolean(accionGeneral) || todasEncendidas}
          >
            <span aria-hidden="true">☼</span>
            {accionGeneral === "encender" ? "Encendiendo..." : "Encender todo"}
          </button>
          <button
            type="button"
            className="boton-todas boton-apagar"
            onClick={() => cambiarTodas(false)}
            disabled={Boolean(accionGeneral) || !leds.some(Boolean)}
          >
            <span aria-hidden="true">⏻</span>
            {accionGeneral === "apagar" ? "Apagando..." : "Apagar todo"}
          </button>
        </div>
      </section>
      {errorControl && <p className="error-control" role="alert">{errorControl}</p>}

      <main className="contenido">
        <section className="plano" aria-label="Maqueta interactiva de la casa">
          <div className="plano-tablero">
            <svg className="plano-dibujo" viewBox="0 0 550 680" role="img" aria-labelledby="titulo-plano">
              <title id="titulo-plano">Distribución de la casa: sala, cocina, habitaciones, pasillo y baño</title>
              <defs>
                <pattern id="cuadricula" width="31" height="31" patternUnits="userSpaceOnUse">
                  <path d="M 31 0 L 0 0 0 31" fill="none" stroke="#b8bec3" strokeWidth="1" />
                </pattern>
              </defs>
              <rect x="10" y="20" width="530" height="640" fill="url(#cuadricula)" />
              <text className="titulo-plano" x="275" y="16">Maqueta</text>
              <g className="paredes">
                <rect x="20" y="31" width="498" height="620" />
                <rect x="32" y="43" width="473" height="596" />
                <path d="M32 217H238V478H225V230H32" />
                <path d="M381 105V217H300V349H312V230H505" />
                <path d="M393 105V217H505" />
                <path d="M300 398V639H312V230" />
                <path d="M32 527H238V540H32" />
                <path d="M225 583V639H238V583" />
              </g>
              <g className="rotulos-plano">
                <text x="450" y="105">Cocina</text>
                <text x="450" y="123">Área utilizable</text>
                <text x="450" y="141">5.04 m²</text>
                <text x="271" y="295" className="rotulo-pasillo">Pasillo</text>
                <text x="271" y="309" className="rotulo-pasillo">Área utilizable</text>
                <text x="271" y="323" className="rotulo-pasillo">6.8 m²</text>
              </g>
              <circle className="marca-luz" cx="217" cy="52" r="4" />
              <rect className="marca-luz" x="88" y="46" width="15" height="8" />
            </svg>

            {habitaciones.map(({ nombre, clase, etiqueta, id }) => (
              <button
                type="button"
                key={nombre}
                className={`control-plano ${clase}${leds[id] ? " encendido" : ""}`}
                aria-label={`${leds[id] ? "Apagar" : "Encender"} ${etiqueta}, pin ${PINES_LED[id]}`}
                aria-pressed={leds[id]}
                onClick={() => toggle(id)}
              >
                <span className="indicador-luz" aria-hidden="true" />
                <strong>{nombre}</strong>
                <span>{leds[id] ? "Apagar luz" : "Encender luz"}</span>
                <small>Pin {PINES_LED[id]}</small>
              </button>
            ))}
            <span className="leyenda-plano">MAQUETA · 4 SALIDAS</span>
          </div>
        </section>

        <aside className="resumen" aria-label="Estado de las luces">
          <h2>Estado de iluminación</h2>
          {habitaciones.map(({ nombre, id }) => (
            <div className="estado" key={nombre}>
              <span>{nombre}</span>
              <strong className={leds[id] ? "activo" : ""}>
                {leds[id] ? "Encendida" : "Apagada"}
              </strong>
            </div>
          ))}
          <p className="nota-resumen">Cada control del plano acciona una salida independiente en los pines 5, 6, 7 y 8.</p>
          <div className="temporizador">
            <label htmlFor="segundos">Apagado automático de sala con comedor (5-120 segundos)</label>
            <div className="entrada-tiempo">
              <input
                id="segundos"
                type="number"
                min="5"
                max="120"
                step="1"
                value={segundos}
                onChange={evento => setSegundos(evento.target.value)}
              />
              <span className="unidad-tiempo">seg</span>
            </div>
            <button type="button" className="boton-temporizador" onClick={programar}>
              Programar apagado
            </button>
          </div>
        </aside>
      </main>
    </div>
  );
}
