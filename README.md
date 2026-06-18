# Calculadora VLSM IPv4

Aplicacion web local para calcular subredes VLSM IPv4. Corre en tu PC con Flask y no envia datos a servicios externos.

## Requisitos

- Python 3.10 o superior
- Flask

## Uso en Windows

Haz doble clic en `iniciar.bat`.

El script crea un entorno virtual en `.venv`, instala dependencias y abre la app en:

```text
http://127.0.0.1:5000
```

Si Windows no reconoce Python, instala Python desde https://www.python.org/downloads/ y marca la opcion "Add python.exe to PATH".

## Uso manual

```bash
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
python app.py
```

En macOS o Linux:

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python app.py
```

## Caracteristicas

- Calculo VLSM ordenado de mayor a menor demanda de hosts.
- Tema de pantalla claro u oscuro con colores ajustados para formularios, tablas y resultados.
- Resumen visual del uso del espacio de direcciones.
- Tabla con CIDR, mascara, red, primera IP, ultima IP y broadcast.
- Espacio restante resumido en bloques CIDR.
- Exportacion CSV y copiado de tabla.
- Validacion de entradas y nombres duplicados.
- Atajo `Ctrl+Enter` para calcular.

## Estructura

```text
vlsm_app/
|-- app.py
|-- iniciar.bat
|-- requirements.txt
|-- static/
|   |-- css/
|   |   `-- app.css
|   `-- js/
|       `-- app.js
|-- templates/
|   `-- index.html
`-- tests/
    `-- test_vlsm.py
```

## Preparar para GitHub

El proyecto ya incluye `.gitignore` para excluir entorno virtual, caches, logs y archivos de cobertura. Antes de subirlo, verifica que no aparezcan carpetas como `.venv/`, `__pycache__/` o `.pytest_cache/` en los cambios de Git.

```bash
git init
git add .
git status
git commit -m "Initial VLSM calculator"
```

## Pruebas

```bash
pip install -r requirements.txt
pytest
```
