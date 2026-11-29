// =====================================================================
//  CRACK station micro:bit  (the physical stand, runs on batteries)
//
//  IO Extender for micro:bit V2.0 (DFRobot)
//    P2  <- Gravity Digital Push Button        (reads 1 while pressed)
//    P1  -> Gravity MOSFET Power Controller    -> JF-0826B solenoid
//
//  Button (P2) or micro:bit button A  ->  one short solenoid strike
//                                      +  radio "crack:HIT" to the gateway
//
//  Screen:  💤 no phone   🙂 phone on the stand   ✳ striking
//
//  The solenoid ONLY fires from the physical buttons. Nothing that
//  arrives by radio (and so nothing from a phone) can fire it.
// =====================================================================

const PROJECT = "crack"
const RADIO_GROUP = 77

const STRIKE_MS = 60        // how long the solenoid is powered. 40–100. Longer = harder hit.
                            // Never more than ~150: the coil heats up if held on.
const COOLDOWN_MS = 2500    // wait before the next strike is allowed
const PRESSED = 1           // the Gravity button reads 1 while pressed. Solenoid fires by itself
                            // or the button does nothing? -> change to 0
const REQUIRE_PHONE = false // true = strike only while a phone has claimed the station

const SOLENOID = DigitalPin.P1
const BUTTON = DigitalPin.P2

let phonePlaced = false
let busy = false
let wasPressed = false

const burst = images.createImage(`
    # . # . #
    . # # # .
    # # # # #
    . # # # .
    # . # . #
    `)

pins.digitalWritePin(SOLENOID, 0)   // make sure the solenoid starts OFF
radio.setGroup(RADIO_GROUP)
radio.setTransmitPower(7)

function showState() {
    if (phonePlaced) basic.showIcon(IconNames.Happy, 0)
    else basic.showIcon(IconNames.Asleep, 0)
}

function send(cmd: string) {
    radio.sendString(PROJECT + ":" + cmd)
}

function strike() {
    if (busy) return
    if (REQUIRE_PHONE && !phonePlaced) return
    busy = true
    send("HIT")                       // tell the phone first: the trip through the internet takes ~0.5 s
    pins.digitalWritePin(SOLENOID, 1)
    basic.pause(STRIKE_MS)
    pins.digitalWritePin(SOLENOID, 0)
    send("HIT")                       // copy (the laptop ignores duplicates)
    burst.showImage(0, 0)
    basic.pause(COOLDOWN_MS)
    showState()
    busy = false
}

// ---- radio from the gateway (phone placed / left) ----------------------
radio.onReceivedString(function (msg: string) {
    if (msg == PROJECT + ":PLACED") {
        phonePlaced = true
        if (!busy) showState()
    } else if (msg == PROJECT + ":LEFT") {
        phonePlaced = false
        if (!busy) showState()
    }
})

// ---- buttons ----------------------------------------------------------
input.onButtonPressed(Button.A, function () {
    strike()
})

basic.forever(function () {
    const pressed = pins.digitalReadPin(BUTTON) == PRESSED
    if (pressed && !wasPressed) strike()   // holding the button strikes once; release to strike again
    wasPressed = pressed
    basic.pause(10)
})

// ---- start-up: ask the gateway whether a phone is already here --------
showState()
basic.pause(500)
send("HELLO")
