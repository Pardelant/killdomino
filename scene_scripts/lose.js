let loseTriggered = false; //Evita disparar la derrota dos veces

async function lose() {
    if(playerHP<=0 && !loseTriggered){
        loseTriggered = true;
        console.log("Has perdido")
        await esperar(2000);
        ipcRenderer.send('lose');
    }
}
