const express = require('express');
const app = express();
const bodyParser = require('body-parser');
const Agroblock = require('./blockchain');
const { v1: uuidv1 } = require('uuid');
const nodeAddress = uuidv1().split('-').join('');
const port = process.argv[2]; 
const rp = require('request-promise');


const agroblox = new Agroblock(process.argv[3]);
//console.log('Current node URL:', agroblox.currentNodeUrl);
//console.log('Network nodes array:', agroblox.networkNodes);

app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extend: false }));

//Afficher la blockchain
app.get('/blockchain', function (req, res) {
    res.send(agroblox);
  });

//crée une transaction
app.post('/transaction', function (req, res) {
    const blockIndex = agroblox.createNewTransaction(req.body.amount, req.body.sender, req.body.recipient);
    res.json({ note: `la transaction a été ajouté à la block ${blockIndex}. `}); 
});

//miné un block
app.get('/mine', function(req, res) {
    const lastBlock = agroblox.getLastBlock();
    const previousBlockHash = lastBlock['hash'];
    const currentBlockData = {
        transactions: agroblox.pendingTransactions,
        index: lastBlock['index'] + 1
    };
    const nonce = agroblox.proofOfWork(previousBlockHash, currentBlockData);
    const blockHash = agroblox.hashBlock(previousBlockHash, currentBlockData, nonce);

    agroblox.createNewTransaction(12.5, "00", nodeAddress);

    const newBlock = agroblox.createNewBlock(nonce, previousBlockHash, blockHash);

    res.json({
        note:"Nouveau agroblox miné avec succée",
        block: newBlock
    }); 
});

//Enregistré les noeuds dans notre réseau  //...................

//Enregistre le noeud et le distribuer au reste du réseau
app.post('/register-and-broadcast-node', function(req, res) {
    const newNodeUrl = req.body.newNodeUrl;
    if (agroblox.networkNodes.indexOf(newNodeUrl) == -1) agroblox.networkNodes.push(newNodeUrl);
    
    const regNodesPromises = [];
    agroblox.networkNodes.forEach(networkNodeUrl => {
        const requestOptions = {
            uri:  networkNodeUrl + '/register-node',
            method: 'POST',
            body: { newNodeUrl: newNodeUrl },
            json: true 
        };

        regNodesPromises.push(rp(requestOptions));
    });

    Promise.all(regNodesPromises)
    .then(data => {
        const bulkRegisterOptions = {
            uri: newNodeUrl + '/register-nodes-bulk',
            method: 'POST',
            body: { allNetworkNodes: [ ...agroblox.networkNodes, agroblox.currentNodeUrl ] },
            json: true
        };

       return rp(bulkRegisterOptions);
    })

    .then(data => {
        res.json({ note: 'Nouveau Noeud enregistré sur le réseau avec succès'});
    });
}); 

//enregistré le noeud dans le réseau
app.post('/register-node', function(req, res ) { 
    const newNodeUrl = req.body.newNodeUrl;
    const nodeNotAlreadyPresent = agroblox.networkNodes.indexOf( newNodeUrl )  == -1;
    const notCurrentNode = agroblox.currentNodeUrl !== newNodeUrl; 
    if (nodeNotAlreadyPresent && notCurrentNode) agroblox.networkNodes.push(newNodeUrl);
    res.json({ note: 'Nouveau noeud enregistré avec succès. '})
});


//Permet d'accèder, au noeud enregistré sur le réseau

app.post('/register-nodes-bulk', function(req, res){
    const allNetworkNodes = req.body.allNetworkNodes;
    allNetworkNodes.forEach(networkNodeUrl => {
        const nodeNotAlreadyPresent = agroblox.networkNodes.indexOf(networkNodeUrl) == -1   ;
        const notCurrentNode = agroblox.currentNodeUrl !== networkNodeUrl;
        if (nodeNotAlreadyPresent && notCurrentNode) agroblox.networkNodes.push(networkNodeUrl);
    });  

    res.json({note: 'Enregistrement de noeud en masse ajouté avec succé'})

});


//définir le port d'écoute du noeud 

app.listen(port, function() {

    console.log(`Listening on port ${port}...`);
});