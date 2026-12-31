# 🎬 DomHouse Jellyfin Card

[![hacs_badge](https://img.shields.io/badge/HACS-Custom-orange.svg)](https://github.com/hacs/integration)
[![version](https://img.shields.io/badge/version-v1.0.1-blue.svg)](https://github.com/SalvatoreITA/domhouse-jellyfin-card/releases)
[![license](https://img.shields.io/badge/license-MIT-yellow.svg)](LICENSE)
[![maintainer](https://img.shields.io/badge/maintainer-Salvatore_Lentini_--_DomHouse.it-green.svg)](https://www.domhouse.it)

## 📖 Descrizione

Card Lovelace per **Jellyfin**: mostra cosa è in riproduzione su ogni dispositivo e ti fa comandare tutto dalla plancia.

![Anteprima della card](images/preview.png)

## ✨ Caratteristiche

- **Un riquadro per ogni client attivo**, con copertina e sfondo sfocato.
- **Titolo, serie, stagione ed episodio**, oppure artista e album.
- **Barra di avanzamento** in tempo reale: tocca un punto per spostarti lì.
- **Comandi**: play/pausa, stop, salto indietro e avanti, muto e volume.
- **Trova da sola** tutti i client Jellyfin, oppure li scegli tu.
- **Client inattivi** a scelta, in una riga compatta.
- **Editor grafico**, senza scrivere YAML.
- **Nessuna dipendenza**: non servono altre card.

## 📋 Requisiti

L'integrazione **Jellyfin** configurata in Home Assistant.

> ℹ️ Consigliato **[Jellyfin (DomHouse)](https://github.com/SalvatoreITA/Jellyfin-DomHouse)**: con l'integrazione ufficiale le entità possono cambiare a ogni riconnessione e quelle scelte a mano smettono di funzionare.

## 📦 Installazione

### Opzione A — HACS (consigliata)

1. In HACS apri il menu **⋮ → Repository personalizzati**.
2. Incolla `https://github.com/SalvatoreITA/domhouse-jellyfin-card`, tipo **Dashboard**, poi **Aggiungi**.
3. Cerca **DomHouse Jellyfin Card** e scaricala.
4. Ricarica la pagina del browser (**Ctrl + F5**).

### Opzione B — Manuale

1. Copia `domhouse-jellyfin-card.js` nella cartella `config/www/`.
2. Vai in **Impostazioni → Plance → ⋮ → Risorse** e aggiungi:
   - URL: `/local/domhouse-jellyfin-card.js?v=1.0.1`
   - Tipo: **Modulo JavaScript**
3. Ricarica la pagina del browser (**Ctrl + F5**).

> ℹ️ Se non vedi la voce **Risorse**, attiva la **Modalità avanzata** nel tuo profilo utente.

## ⚙️ Configurazione

Modifica la plancia → **Aggiungi scheda** → cerca **DomHouse Jellyfin Card**.

In YAML:

```yaml
type: custom:domhouse-jellyfin-card
title: Jellyfin
auto: true
show_inactive: false
```

| Opzione | Obbligatoria | Default | Descrizione |
| ----- | ----- | ----- | ----- |
| `title` | No | `Jellyfin` | Titolo della card. |
| `auto` | No | `true` | Trova da sola i client Jellyfin. |
| `entities` | Solo con `auto: false` | — | Elenco dei `media_player` da mostrare. |
| `sensor` | No | automatico | Sensore dei client attivi. |
| `show_inactive` | No | `false` | Mostra anche i client inattivi. |
| `show_volume` | No | `true` | Mostra muto e volume. |
| `show_header` | No | `true` | Mostra l'intestazione. |
| `seek_back` | No | `10` | Secondi del salto indietro: 5, 10, 15 o 30. |
| `seek_forward` | No | `30` | Secondi del salto avanti: 5, 10, 15 o 30. |

Toccando la copertina si apre il dettaglio dell'entità.

## 🔧 Problemi comuni

- **"Custom element doesn't exist"**: la risorsa non è caricata. Ricarica con **Ctrl + F5** e controlla che sia presente in **Risorse**.
- **"Nessuna riproduzione in corso"** mentre guardi qualcosa: attiva *Mostra client inattivi* e controlla lo stato del dispositivo.
- **Un comando non risponde**: non tutte le app Jellyfin accettano tutti i comandi a distanza, in particolare il volume.
- **Vedo ancora la versione vecchia dopo un aggiornamento**: svuota la cache del browser o dell'app. Con l'installazione manuale cambia anche il numero dopo `?v=`.

## ☕ Supporta il Progetto

Ogni piccolo supporto fa un'enorme differenza: mi aiuta a mantenere vivo l'entusiasmo e mi stimola a creare e condividere nuove soluzioni per la community. Grazie di cuore per il tuo aiuto! 🚀

[![ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/salvatore_dh)

## 📄 Licenza

Distribuita con licenza [MIT](LICENSE).

## ❤️ Crediti
Sviluppato da [Salvatore Lentini - DomHouse.it](https://www.domhouse.it)
