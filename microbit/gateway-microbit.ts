// =====================================================================
//  GATEWAY micro:bit  (stays plugged into the laptop with USB)
//  radio  <->  USB serial  <->  laptop gateway page
//
//  Paste into a NEW, EMPTY MakeCode project, in JavaScript mode.
//
//  Screen:  ✓ = running
//           top-right dot blinks every 2 s   = heartbeat to the laptop
//           bottom-right dot blinks          = laptop sent something (-> radio)
//           bottom-left dot blinks           = radio message passed to the laptop
// =====================================================================

const RADIO_GROUP = 77

// A line of spaces sent after every message. The micro:bit's USB chip holds
// short messages back until it has a full 64-byte packet; this pushes each
// message out immediately. Keep it in any modified version of this program.
const PAD = "                                                              "

radio.setGroup(RADIO_GROUP)
radio.setTransmitPower(7)
serial.redirectToUSB()
serial.setBaudRate(BaudRate.BaudRate115200)
basic.showIcon(IconNames.Yes, 0)

function toLaptop(msg: string) {
    serial.writeLine(msg)
    serial.writeLine(PAD)
}

// Remove spaces / \r at both ends (written by hand, so it works in every MakeCode version)
function clean(s: string): string {
    let start = 0
    let end = s.length
    while (start < end && (s.charAt(start) == " " || s.charAt(start) == "\r")) start++
    while (end > start && (s.charAt(end - 1) == " " || s.charAt(end - 1) == "\r")) end--
    return s.substr(start, end - start)
}

function blink(x: number, y: number) {
    led.plot(x, y)
    basic.pause(60)
    led.unplot(x, y)
}

// ---- laptop -> radio -------------------------------------------------
serial.onDataReceived(serial.delimiters(Delimiters.NewLine), function () {
    const line = clean(serial.readUntil(serial.delimiters(Delimiters.NewLine)))
    if (line.length == 0) return
    if (line == "gateway:HELLO") {
        toLaptop("gateway:READY")
        return
    }
    // radio strings are at most 19 characters
    if (line.length > 19 || line.indexOf(":") < 1) return
    radio.sendString(line)
    basic.pause(30)
    radio.sendString(line)   // send twice: radio sometimes drops a packet
    blink(4, 4)
})

// ---- radio -> laptop -------------------------------------------------
radio.onReceivedString(function (msg: string) {
    toLaptop(msg)
    blink(0, 4)
})

// ---- heartbeat -------------------------------------------------------
basic.forever(function () {
    toLaptop("gateway:ALIVE")
    led.toggle(4, 0)
    basic.pause(2000)
})
